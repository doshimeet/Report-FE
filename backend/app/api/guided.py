"""Data discovery, scope checks, and outline creation for Guided report."""
import hashlib
from typing import Annotated

from fastapi import APIRouter, Header, Query, Request
from pydantic import Field, StringConstraints, ValidationError
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app import data360, db, guided
from app.api.reports import not_in_the_catalog, start_job
from app.auth import Caller
from app.errors import Failure, Problem, invalid
from app.report_intent import infer_layout
from app.schemas import CreateReport, JobAccepted, Model

router = APIRouter(prefix="/guided")
SearchText = Annotated[str, Query(min_length=2, max_length=100)]


class Question(Model):
    question: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]
    economy_hints: list[Annotated[str, StringConstraints(strip_whitespace=True, max_length=100)]] = Field(
        default_factory=list, max_length=6)


class GuidedAccepted(JobAccepted):
    report_id: str


class ReviewRequest(Model):
    question: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]
    report_type: str
    scope: guided.Scope | None = None


class IndicatorMetadata(Model):
    unit: str | None
    definition: str | None


@router.post("/discover", response_model=guided.Discovery)
def discover(body: Question):
    return guided.discover(body.question, body.economy_hints)


@router.get("/indicators", response_model=list[guided.IndicatorChoice])
def indicators(q: SearchText, economies: Annotated[str, Query(max_length=550)] = ""):
    try:
        return guided.indicator_choices(q, economies.split(";") if economies else [])
    except Failure as error:
        raise Problem(502, "source-unavailable", "Indicator search did not complete", error.message) from error


@router.get("/indicators/{database}/{id}")
def indicator_metadata(database: guided.Code, id: guided.Code) -> IndicatorMetadata:
    try:
        metadata = data360.indicator(database, id)
    except Failure as error:
        status = 404 if error.code == "indicator-not-found" else 502
        raise Problem(status, error.code, "Indicator details are unavailable", error.message) from error
    return IndicatorMetadata(
        unit=metadata.get("measurement_unit"),
        definition=metadata.get("definition_long") or metadata.get("definition_short"),
    )


def check_scope(scope: guided.Scope):
    try:
        return guided.coverage(scope)
    except Failure as error:
        if error.code in ("indicator-not-found", "too-many-rows", "period-order", "duplicate-selection"):
            raise invalid([{"field": "scope", "message": error.message}]) from error
        raise Problem(502, "source-unavailable", "Coverage could not be checked", error.message) from error


@router.post("/coverage", response_model=list[guided.Coverage])
def coverage(body: guided.Scope):
    return check_scope(body)


@router.post("/review", response_model=guided.Review)
def review(body: ReviewRequest):
    try:
        return guided.preview(body.question, body.report_type, body.scope)
    except Failure as error:
        raise invalid([{"field": "report_type", "message": error.message}]) from error


def latest_plan(session: db.Db, report: db.Report):
    return session.scalar(select(db.Job).where(db.Job.report_id == report.id, db.Job.kind == "plan",
                                               db.Job.instruction == guided.PLAN_INSTRUCTION)
                          .order_by(db.Job.created_at.desc(), db.Job.id.desc()).limit(1))


@router.post("/reports", status_code=202)
def create_report(body: CreateReport, request: Request, user: Caller, session: db.Db,
                  key: Annotated[str | None, Header(alias="Idempotency-Key", max_length=128)] = None) -> GuidedAccepted:
    intake = body.intake
    errors = not_in_the_catalog(intake)
    if intake.report_type == "scratch" or not intake.indicators or any(i.source != "data360" for i in intake.indicators):
        errors.append({"field": "intake.indicators", "message": "Select a report format and at least one Data360 series."})
    if errors:
        raise invalid(errors)
    stored = intake.model_dump(by_alias=True)
    stored.setdefault("output_layout", infer_layout(intake.request))
    report_id = "rep_" + hashlib.sha256(f"{user.id}\0{key}".encode()).hexdigest()[:24] if key else db.new_id("rep")
    report = session.get(db.Report, report_id)
    if report:
        if report.owner_id != user.id or not same_request(report.intake, stored):
            raise Problem(409, "wrong-state", "The request changed", "Start a new outline request.")
        previous = latest_plan(session, report)
        if previous and previous.status != "failed":
            return {"report_id": report_id, "job_id": previous.id}
    else:
        try:
            scope = guided.Scope(economies=intake.economies, period=stored["period"],
                                 indicators=[{"database": i.database, "id": i.id} for i in intake.indicators])
        except ValidationError as error:
            raise invalid([{"field": "intake", "message": "Select valid economy codes, series and years."}]) from error
        if intake.mode != "freeform":
            results = check_scope(scope)
            if problems := guided.issues(results, intake.report_type == "comparative_analysis"):
                raise invalid([{"field": "intake.indicators", "message": problem} for problem in problems])
        now = db.now()
        report = db.Report(id=report_id, owner_id=user.id, owner_name=user.name, title=body.title or intake.request[:80],
                           status="intake", created_at=now, updated_at=now, intake=stored)
        session.add(report)
    try:
        job = start_job(session, request, report, "plan", 1, "planning", instruction=guided.PLAN_INSTRUCTION)
    except IntegrityError:
        session.rollback()
        report = session.get(db.Report, report_id)
        if report and report.owner_id == user.id and same_request(report.intake, stored) and (previous := latest_plan(session, report)):
            return {"report_id": report_id, "job_id": previous.id}
        raise
    return {"report_id": report_id, **job}


def same_request(saved: dict, incoming: dict) -> bool:
    # Older submissions can retry with their original key after this field was introduced.
    return saved == incoming or ("output_layout" not in saved and saved == {
        key: value for key, value in incoming.items() if key != "output_layout"
    })
