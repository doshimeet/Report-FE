"""Versions: the report as it was at one moment, kept with the claims it was written from."""
from urllib.parse import urlsplit

from app import db, schemas, verifier


def create(report: db.Report, event: str) -> db.Version:
    version = db.Version(id=db.new_id("ver"), number=len(report.versions) + 1, event=event, created_at=db.now(),
                         verified=report.verified, snapshot={})
    report.versions.append(version)
    version.snapshot = snapshot(report)
    return version


def snapshot(report: db.Report) -> dict:
    shown = schemas.Report.model_validate(report, from_attributes=True)
    return {"report": shown.model_dump(mode="json", by_alias=True),
            "claims": [row.data | {"verdict": row.verdict} for row in report.claim_rows]}


def save_document(session, report: db.Report) -> None:
    document = snapshot(report)
    row = session.get(db.ReportDocument, report.id)
    if row is None:
        session.add(db.ReportDocument(report_id=report.id, document=document))
    else:
        row.document = document


def source_url(claim: dict) -> str:
    url = claim.get("evidence_url") or ""
    try:
        address = urlsplit(url)
    except ValueError:
        return ""
    return url if address.scheme in ("https", "http") and address.netloc else ""


def evidence_links(version: db.Version) -> dict:
    snapshot = version.snapshot
    claims = {claim["id"]: claim for claim in snapshot["claims"]}
    links = {}
    for page in snapshot["report"]["pages"]:
        for widget in page["widgets"]:
            sources = {}
            for id, _ in verifier.marks([widget.get("content"), widget.get("insight")]):
                if (claim := claims.get(id)) and (url := source_url(claim)):
                    sources[url] = f"{claim['database']['name']} · {claim['indicator']['name']}"
            if sources:
                links[widget["id"]] = [{"label": label, "url": url} for url, label in sources.items()]
    return links
