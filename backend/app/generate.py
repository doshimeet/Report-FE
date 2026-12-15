"""The generate job: fetches the rows of each indicator, stores them as claims and fills the widgets."""
import json
import logging

from sqlalchemy import select

from app import data360, db, sources, verifier, widget_data, writer
from app.builders import BUILDERS, source_line
from app.errors import Failure

log = logging.getLogger(__name__)
# Failures that another try will not change.
FINAL = ("no-data", "too-many-rows", "indicator-not-found", "ambiguous-data", "invalid-pie", "no-matched-points")


def apply(session, report: db.Report, job: db.Job) -> None:
    """Fills every widget that is not filled yet, or the one widget the job names.

    The rows, the claims and the widgets of one indicator are saved together. A job that stops half way keeps what
    it finished, and builds only the rest when it runs again.
    """
    every = [widget for page in report.pages for widget in page.widgets]
    waiting = [widget for widget in every if widget.id == job.widget_id if job.widget_id] if job.widget_id else \
        [widget for widget in every if widget.state in ("planned", "generating", "failed") and widget.type != "studio"]
    job.done = job.total - len(waiting)
    for widget in waiting:
        widget.state, widget.stage = "generating", "claims" if widget.type in BUILDERS else "write"
    session.commit()
    # A row the report already holds as a claim is not stored a second time.
    known = {claim.data["fingerprint"]: claim.data
             for claim in session.scalars(select(db.Claim).where(db.Claim.report_id == report.id))}
    groups = {}
    for widget in waiting:
        if widget.type in BUILDERS:
            groups.setdefault(json.dumps(widget.plan, sort_keys=True), []).append(widget)
    fetched_series = {}
    for widgets in groups.values():
        target = widgets[0].plan
        try:
            series = [get_series(ref, target, fetched_series) for ref in
                      [target["indicator"], *target.get("additional_indicators", [])]]
        except Failure as error:
            log.warning("job %s: %s", job.id, error.message)
            for widget in widgets:
                fail(widget, job, error.message, error.code not in FINAL)
        else:
            new = {claim["fingerprint"]: claim for _, fetched in series for claim in fetched
                   if claim["fingerprint"] not in known}
            session.add_all(db.Claim(id=claim["id"], report_id=report.id, data=claim) for claim in new.values())
            known.update(new)
            series = [(indicator, [known[claim["fingerprint"]] for claim in fetched]) for indicator, fetched in series]
            made = [claim for _, rows in series for claim in rows]
            for widget in widgets:
                try:
                    content = build_data(widget.type, target, series, widget.content)
                except Failure as error:
                    fail(widget, job, error.message, error.code not in FINAL)
                else:
                    widget.content, widget.source_line = content, source_line(made)
                    # Multi-indicator views describe their axes or figures directly.
                    if ((widget.insight or {}).get("origin") != "hand" and
                            target.get("display") not in ("pie", "scatter", "map", "stats")):
                        widget.insight = data_insight(widget.type, made, report.intake, job.instruction)
                    filled(widget, job)
        job.done += len(widgets)
        job.updated_at = db.now()
        db.touch(session, report)
        session.commit()
    # The texts come last. Each is written from the claims the report now holds, and from nothing else.
    made = list(known.values())
    for widget in waiting:
        if widget.type in BUILDERS:
            continue
        if made:
            widget.content = writer.write(made, report.intake, job.instruction)
            widget.source_line = source_line(made)
            filled(widget, job)
        else:
            fail(widget, job, "No data was fetched, so there is nothing to write from.", True)
        job.done += 1
        job.updated_at = db.now()
        db.touch(session, report)
        session.commit()
    verifier.run(report)


def build_data(kind: str, target: dict, series: list, previous: dict | None) -> dict:
    indicator, main = series[0]
    for _, observations in series:
        widget_data.observations(observations)
    content = (widget_data.build(target["display"], series, target["economies"])
               if target.get("display") else BUILDERS[kind](indicator, main))
    if (previous or {}).get("chart_type") in content.get("allowed_chart_types", []):
        content["chart_type"] = previous["chart_type"]
    for metadata, observations in series:
        expected = len(target["economies"])
        if metadata.get("periodicity") == "Annual":
            expected *= target["period"]["to"] - target["period"]["from"] + 1
            available = len({(claim["economy"]["code"], claim["period"]) for claim in observations})
        else:
            available = len({claim["economy"]["code"] for claim in observations})
        if available < expected:
            content["partial_data"] = True
            break
    return content


def data_insight(kind: str, made: list[dict], intake=None, instruction=None, *, allow_model=True) -> dict:
    insight = writer.insight(kind, made, intake, instruction, allow_model=allow_model)
    if insight is not None:
        return insight
    first, last = min(claim["period"] for claim in made), max(claim["period"] for claim in made)
    scope = f"{first} to {last}" if first != last else first
    description = (f"Latest available values within {scope}." if kind == "kpi" else
                   f"Data360 observations for {scope}.")
    return {"origin": "template", "children": [{"text": description}]}


def get_series(ref: dict, target: dict, cache: dict, *, refresh=False) -> tuple[dict, list[dict]]:
    first, last = target["period"]["from"], target["period"]["to"]
    economies = target["economies"]
    query = ((target.get("query") or {}).get("arguments") if ref == target["indicator"] else None)
    key = (ref.get("source"), ref["database"], ref["id"], tuple(economies), first, last, json.dumps(query, sort_keys=True))
    if key not in cache:
        source = sources.of(ref)
        about = source.indicator(ref["database"], ref["id"])
        observations = (data360.claims(about, economies, first, last, query=query, refresh=refresh)
                        if source is data360 and (query is not None or refresh) else source.claims(about, economies, first, last))
        cache[key] = about, observations
    return cache[key]


def filled(widget: db.Widget, job: db.Job) -> None:
    widget.state, widget.failure, widget.stage = "draft", None, None
    if job.widget_id:
        # A widget built again on its own is a new edit of it. An edit based on the old one is then stale.
        widget.row_version += 1


def fail(widget: db.Widget, job: db.Job, reason: str, retryable: bool) -> None:
    widget.state, widget.stage = "failed", None
    widget.failure = {"reason": reason, "retryable": retryable, "correlation_id": job.correlation_id}
