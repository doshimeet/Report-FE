"""Refresh an immutable report using its saved queries and deterministic builders."""

from copy import deepcopy
from types import SimpleNamespace

from sqlalchemy import update

from app import catalog, checks, db, generate, report_layout, verifier, versions, writer
from app.builders import BUILDERS, source_line
from app.errors import Failure

EVENTS = ("finalised", "refreshed")


def version_id(job_id: str) -> str:
    return "ver_" + job_id.removeprefix("job_")


def data_widgets(snapshot: dict):
    return [widget for page in snapshot["report"]["pages"] for widget in page["widgets"]
            if widget["type"] in BUILDERS and widget["state"] != "hidden" and widget.get("plan")
            and widget["plan"]["indicator"].get("source", "data360") == "data360"]


def refresh(session, report: db.Report, job: db.Job) -> None:
    source = session.get(db.Version, job.instruction)
    if source is None or source.report_id != report.id or source.event not in EVENTS:
        raise Failure("not-found", "The published version no longer exists.")
    if session.get(db.Version, version_id(job.id)) is not None:
        job.done = job.total
        return
    updated = deepcopy(source.snapshot)
    observed, fetched = {}, {}
    known = {claim["id"]: claim for claim in updated["claims"]}
    for widget in data_widgets(updated):
        target = widget["plan"]
        try:
            series = [generate.get_series(ref, target, fetched, refresh=True)
                      for ref in [target["indicator"], *target.get("additional_indicators", [])]]
            content = generate.build_data(widget["type"], target, series, widget["content"])
        except Failure as error:
            manual = widget.get("insight") if (widget.get("insight") or {}).get("origin") == "hand" else None
            widget.update(content=None, insight=manual, source_line=None, state="failed", verified=None,
                          failure={"reason": error.message, "retryable": True, "correlation_id": job.correlation_id})
        else:
            made = [claim for _, claims in series for claim in claims]
            observed.update({claim["id"]: claim for claim in made})
            widget.update(content=content, source_line=source_line(made), state="finalised", failure=None)
            widget["plan"]["unit"] = series[0][0].get("measurement_unit")
            if (widget.get("insight") or {}).get("origin") != "hand":
                widget["insight"] = generate.data_insight(widget["type"], made, allow_model=False)
        job.done += 1

    known.update(observed)
    counts = {"n": 0, "m": 0}
    verdicts = {}
    for page in updated["report"]["pages"]:
        for widget in page["widgets"]:
            if widget["state"] == "hidden":
                continue
            if widget["type"] == "narrative" and widget.get("source_line") and not (widget.get("content") or {}).get("author_edited"):
                if observed:
                    widget.update(content=writer.write(list(observed.values()), allow_model=False),
                                  source_line=source_line(list(observed.values())), state="finalised", failure=None)
                else:
                    widget.update(content=None, state="failed", verified=None,
                                  failure={"reason": "Data360 returned no values for this refresh.", "retryable": True})
            if widget.get("content") is not None:
                (widget["content"], widget["insight"]), count = verifier.check([widget["content"], widget["insight"]], known)
                widget["verified"] = count
                for id, verified in verifier.marks([widget["content"], widget["insight"]]):
                    verdicts[id] = verdicts.get(id, True) and verified
                for key in counts:
                    counts[key] += count[key]

    # Lock the report row while allocating a version number. Earlier snapshots are never updated.
    session.execute(update(db.Report).where(db.Report.id == report.id).values(updated_at=db.now()))
    if session.get(db.Version, version_id(job.id)) is not None:
        return
    session.expire(report, ["versions"])
    number = len(report.versions) + 1
    at = db.now()
    version = db.Version(id=version_id(job.id), report_id=report.id, number=number, event="refreshed",
                         created_at=at, verified=counts, snapshot=updated)
    updated["report"].update(current_version={"id": version.id, "number": number, "event": version.event},
                             updated_at=at.strftime("%Y-%m-%dT%H:%M:%SZ"), verified=counts)
    saved = {id: claim for id, claim in known.items() if id in observed or id in verdicts}
    updated["claims"] = [claim | {"verdict": {
        "status": "verified" if verdicts[id] else "failed", "checked_at": updated["report"]["updated_at"],
        "policy": verifier.POLICY, "verifier": verifier.VERIFIER,
    } if id in verdicts else None} for id, claim in saved.items()]
    updated["report"]["claims"] = {
        id: {"id": id, "value": claim["value"], "unit": claim["unit"]["name"],
             "indicator": claim["indicator"]["name"], "economy": claim["economy"]["name"],
             "period": claim["period"], "source": claim["source"]["name"],
             "dataset": claim["database"]["name"], "evidence_url": claim.get("evidence_url")}
        for id, claim in saved.items()
    }
    run = checks.run(version)
    if catalog.CHECKS.enforce and run.decision == "fail":
        raise Failure("checks-blocking", "The updated values did not pass the publication checks.")
    session.add(version)


def read(version: db.Version) -> dict:
    report = version.snapshot["report"]
    pages = []
    for page in report["pages"]:
        if "sections" not in page:
            widgets = [SimpleNamespace(**(widget | {"position": index})) for index, widget in enumerate(page["widgets"])]
            page = {**page, "sections": report_layout.sections(SimpleNamespace(**(page | {"widgets": widgets})))}
        pages.append(page)
    return {"id": version.id, "number": version.number, "created_at": version.created_at.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "report": {**report, "pages": pages}, "sources": versions.evidence_links(version),
            "can_refresh": bool(data_widgets(version.snapshot))}
