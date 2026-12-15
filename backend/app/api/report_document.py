"""The report canvas, saved layout, and owner-only published versions."""

from fastapi import APIRouter, Request

from app import db, published, report_layout, versions
from app.api.pages import open_for_layout
from app.api.reports import own_report, start_job
from app.auth import Caller
from app.errors import Problem
from app.schemas import JobAccepted, Report

router = APIRouter()


@router.put("/reports/{id}/document")
def save_document(id: str, body: report_layout.LayoutSave, user: Caller, session: db.Db) -> Report:
    report = own_report(session, user, id)
    open_for_layout(report)
    if body.row_version != report.row_version:
        raise Problem(409, "stale-write", "The report changed since it was loaded",
                      "Load the latest report and reapply your changes.", current_row_version=report.row_version)
    report_layout.apply(session, report, body)
    versions.save_document(session, report)
    session.commit()
    return report


def own_version(id: str, user: Caller, session: db.Db) -> tuple[db.Version, db.Report]:
    version = session.get(db.Version, id)
    if version is None or version.event not in published.EVENTS:
        raise Problem(404, "not-found", "Published version not found", "No published version has this ID.")
    return version, own_report(session, user, version.report_id)


@router.get("/published/{id}")
def read_published(id: str, user: Caller, session: db.Db):
    version, _ = own_version(id, user, session)
    return published.read(version)


@router.post("/published/{id}/refresh", status_code=202)
def refresh(id: str, request: Request, user: Caller, session: db.Db) -> JobAccepted:
    version, report = own_version(id, user, session)
    targets = published.data_widgets(version.snapshot)
    if not targets:
        raise Problem(409, "wrong-state", "No Data360 queries to refresh", "This version has no Data360 widgets.")
    return start_job(session, request, report, "refresh", len(targets), report.status, instruction=version.id)
