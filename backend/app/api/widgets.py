"""Widgets: read one, and save what the author changed by hand. Every save runs the check again."""
import re

from fastapi import APIRouter, Request, Response
from pydantic import ValidationError
from sqlalchemy import select

from app import db, plan, sources, verifier, widget_data
from app.api.reports import needs_model, own_report, start_job
from app.auth import Caller
from app.errors import Failure, Problem, invalid
from app.schemas import (Assist, ChartEdit, Created, DraftEdit, JobAccepted, NewWidget, Proposal, Report, StudioContent,
                         TextContent, Widget, WidgetSectionMove)

router = APIRouter()


def own_widget(session, user, id: str) -> tuple[db.Widget, db.Report]:
    widget = session.get(db.Widget, id)
    report = widget and session.get(db.Report, session.get(db.Page, widget.page_id).report_id)
    # Another author's widget answers like one that does not exist.
    if widget is None or report.owner_id != user.id:
        raise Problem(404, "not-found", "Widget not found", "No widget has this ID.")
    return widget, report


def parsed(model, value, field: str):
    try:
        return model.model_validate(value)
    except ValidationError as error:
        raise invalid([{"field": ".".join([field, *map(str, e["loc"])]), "message": e["msg"]} for e in error.errors()])


def report_widgets(report):
    return {widget.id: widget for page in report.pages for widget in page.widgets}


def group_kind(widget):
    return (widget.content or {}).get("kind") if widget and widget.type == "studio" else None


def section_target(report, id):
    section = report_widgets(report).get(id)
    if group_kind(section) != "container" or section.state == "hidden":
        raise invalid([{"field": "section_id", "message": "Choose a section in this report."}])
    return section


def revise_section(section, targets):
    if targets == section.content["targets"]:
        return
    section.content = section.content | {"targets": targets,
        "offsets": {key: value for key, value in section.content.get("offsets", {}).items() if key in targets},
        "selection": section.content["selection"] if section.content["selection"] in targets else ""}
    section.row_version += 1


def add_to_section(section, widget, before_id=None):
    if group_kind(widget) in ("container", "view-switcher", "page-break"):
        raise invalid([{"field": "section_id", "message": "Place the section or page break directly in the report."}])
    if before_id == widget.id and widget.id in section.content["targets"]:
        return
    targets = [id for id in section.content["targets"] if id != widget.id]
    if len(targets) >= 30:
        raise invalid([{"field": "section_id", "message": "This section already has 30 widgets."}])
    if before_id is not None and before_id not in targets:
        raise invalid([{"field": "before_id", "message": "Choose a widget in the destination section."}])
    targets.insert(targets.index(before_id) if before_id else len(targets), widget.id)
    revise_section(section, targets)


@router.patch("/widgets/{id}/section")
def move_widget_section(id: str, body: WidgetSectionMove, user: Caller, session: db.Db) -> Report:
    widget, report = own_widget(session, user, id)
    if report.status not in ("outline", "draft") or widget.state in ("hidden", "generating"):
        raise Problem(409, "wrong-state", "The widget cannot move now", "Open an editable report to move a widget.")
    widgets = report_widgets(report)
    previous = next((item for item in widgets.values() if group_kind(item) in ("container", "view-switcher")
                     and id in item.content["targets"]), None)
    if body.section_id:
        target = section_target(report, body.section_id)
        add_to_section(target, widget, body.before_id)
    elif previous:
        page = session.get(db.Page, previous.page_id)
        target = plan.widget("studio", "Section", "full", None)
        target.state, target.verified = "draft", {"n": 0, "m": 0}
        target.content = StudioContent(kind="container", targets=[id]).model_dump()
        insert_at = page.widgets.index(previous) + 1
        page.widgets.insert(insert_at, target)
        for position, item in enumerate(page.widgets):
            item.position = position
    else:
        return report
    if previous and previous != target:
        revise_section(previous, [key for key in previous.content["targets"] if key != id])
    db.touch(session, report)
    session.commit()
    return report


def studio_content(report: db.Report, widget: db.Widget, content: StudioContent) -> dict:
    current = widget.content or {}
    if current and current["kind"] != content.kind:
        raise invalid([{"field": "content.kind", "message": "Add a new widget to use a different type."}])
    ids = set(content.targets)
    if content.offsets and (content.kind != "container" or not set(content.offsets) <= ids):
        raise invalid([{"field": "content.offsets", "message": "Set positions for widgets in this container."}])
    if ids:
        widgets = report_widgets(report)
        if len(ids) != len(content.targets) or widget.id in ids or not ids <= widgets.keys():
            raise invalid([{"field": "content.targets", "message": "Choose distinct widgets from this report."}])
        if content.kind in ("container", "view-switcher"):
            adopted = {target for item in widgets.values() if item.id != widget.id and item.type == "studio"
                       and item.content["kind"] in ("container", "view-switcher")
                       for target in item.content["targets"]}
            if ids & adopted or any(widgets[id].type == "studio" and widgets[id].content["kind"] in
                                    ("container", "view-switcher", "page-break") for id in ids):
                raise invalid([{"field": "content.targets", "message": "Choose widgets outside other containers or views."}])
        elif content.kind != "filter" or any(widgets[id].type not in ("chart", "table", "kpi") for id in ids):
            raise invalid([{"field": "content.targets", "message": "Filters can target connected charts, tables, and values."}])
    return content.model_dump()


def change(widget: db.Widget, report: db.Report, title: str | None, content: dict | None) -> None:
    """Puts a new title or new content on a widget. What the author may change depends on the type."""
    if title:
        widget.title = title
    if content is None:
        return
    if widget.type == "studio":
        widget.content = studio_content(report, widget, parsed(StudioContent, content, "content"))
    elif widget.type == "narrative":
        widget.content = parsed(TextContent, content, "content").model_dump()
    elif widget.type == "chart":
        chosen, offered = parsed(ChartEdit, content, "content").chart_type, widget.content["allowed_chart_types"]
        if chosen not in offered:
            raise invalid([{"field": "content.chart_type", "message": f"Pick one of: {', '.join(offered)}."}])
        widget.content = widget.content | {"chart_type": chosen}
        if widget.plan and chosen in ("line", "bar", "area") and chosen != widget.plan.get("display"):
            widget.plan = widget.plan | {"display": chosen}
    else:
        raise invalid([{"field": "content", "message": "The numbers of this widget come from data. "
                                                       "Its title and its insight can be edited."}])


@router.get("/widgets/{id}/draft")
def read_widget(id: str, user: Caller, session: db.Db) -> Widget:
    return own_widget(session, user, id)[0]


@router.patch("/widgets/{id}/draft")
def save_edit(id: str, body: DraftEdit, user: Caller, session: db.Db) -> Widget:
    widget, report = own_widget(session, user, id)
    writable = report.status == "draft" or (
        report.status == "outline" and widget.type in ("narrative", "studio") and widget.plan is None
    )
    if not writable or widget.state not in ("draft", "hidden"):
        raise Problem(409, "wrong-state", "The widget cannot be edited now",
                      f"The report is in status {report.status} and the widget in state {widget.state}. "
                      "A filled widget of a draft can be edited.")
    if body.row_version != widget.row_version:
        raise Problem(409, "stale-write", "The widget changed since it was loaded",
                      f"Row version {body.row_version} was sent and the stored version is {widget.row_version}. "
                      "Load the widget again and reapply the edit.", current_row_version=widget.row_version)
    change(widget, report, body.title, body.content)
    if body.state:
        widget.state = body.state
    if "insight" in body.model_fields_set:
        said = body.insight and body.insight.model_dump()["children"]
        widget.insight = {"children": said, "origin": "author"} if said else None
    widget.row_version += 1
    verifier.run(report)
    report.updated_at = db.now()
    session.commit()
    return widget


def editable(widget: db.Widget, report: db.Report) -> None:
    if report.status != "draft" or widget.state == "generating":
        raise Problem(409, "wrong-state", "The widget cannot be worked on now",
                      f"The report is in status {report.status} and the widget in state {widget.state}. "
                      "A widget of a draft can be worked on when no job runs on it.")


@router.post("/widgets/{id}/regenerate", status_code=202)
def regenerate(id: str, request: Request, user: Caller, session: db.Db) -> JobAccepted:
    """Builds one widget again from the source, whether it failed or is filled."""
    widget, report = own_widget(session, user, id)
    editable(widget, report)
    if widget.type == "studio":
        raise invalid([{"field": "widget", "message": "Edit this widget directly in its settings."}])
    widget.state = "generating"
    return start_job(session, request, report, "generate", 1, "draft", widget)


@router.post("/widgets/{id}/assist", status_code=202)
def assist(id: str, body: Assist, request: Request, user: Caller, session: db.Db) -> JobAccepted:
    """Asks the AI model to change one widget. The job ends with a proposal on the widget."""
    widget, report = own_widget(session, user, id)
    editable(widget, report)
    if widget.type == "studio":
        raise invalid([{"field": "widget", "message": "Edit this widget directly in its settings."}])
    if widget.state != "draft" or widget.proposal:
        raise Problem(409, "wrong-state", "The widget cannot take a request now",
                      "The widget must be filled and on show, with no proposal waiting for an answer.")
    needs_model()
    widget.state = "generating"
    return start_job(session, request, report, "assist", 1, "draft", widget, body.instruction)


@router.get("/widgets/{id}/proposals")
def list_proposals(id: str, user: Caller, session: db.Db) -> list[Proposal]:
    """Every proposal made for the widget, newest first, whatever became of it."""
    return own_widget(session, user, id)[0].proposals[::-1]


@router.get("/reports/{id}/proposals")
def list_report_proposals(id: str, user: Caller, session: db.Db) -> list[Proposal]:
    """Every proposal made in the report, newest first. A widget removed for good takes its own with it."""
    report = own_report(session, user, id)
    return session.scalars(select(db.Proposal).where(db.Proposal.report_id == report.id)
                           .order_by(db.Proposal.created_at.desc(), db.Proposal.id.desc())).all()


def own_proposal(session, user, id: str) -> tuple[db.Proposal, db.Widget, db.Report]:
    proposal = session.get(db.Proposal, id)
    report = proposal and session.get(db.Report, proposal.report_id)
    if proposal is None or report.owner_id != user.id:
        raise Problem(404, "not-found", "Proposal not found", "No proposal has this ID.")
    if proposal.status != "pending":
        raise Problem(409, "wrong-state", "The proposal is already answered", f"It was {proposal.status}.")
    return proposal, session.get(db.Widget, proposal.widget_id), report


@router.post("/proposals/{id}/accept")
def accept(id: str, user: Caller, session: db.Db) -> Widget:
    """Puts what the proposal holds in place of the widget's own, and runs the check again."""
    proposal, widget, report = own_proposal(session, user, id)
    editable(widget, report)
    if proposal.based_on != widget.row_version:
        raise Problem(409, "stale-write", "The widget changed since the proposal was made",
                      "Reject the proposal and ask again.", current_row_version=widget.row_version)
    change(widget, report, proposal.title, proposal.content)
    if proposal.insight:
        widget.insight = proposal.insight
    widget.row_version += 1
    proposal.status, proposal.decided_at = "accepted", db.now()
    verifier.run(report)
    report.updated_at = db.now()
    session.commit()
    return widget


@router.post("/proposals/{id}/reject")
def reject(id: str, user: Caller, session: db.Db) -> Proposal:
    """Leaves the widget as it is. The proposal stays in the widget's history."""
    proposal, _, report = own_proposal(session, user, id)
    proposal.status, proposal.decided_at = "rejected", db.now()
    report.updated_at = db.now()
    session.commit()
    return proposal


@router.post("/widgets", status_code=201)
def add_widget(body: NewWidget, request: Request, user: Caller, session: db.Db) -> Created:
    """Adds a widget to a page or to a section on that page."""
    page = session.get(db.Page, body.page_id)
    if page is None:
        raise Problem(404, "not-found", "Page not found", "No page has this ID.")
    report = own_report(session, user, page.report_id)
    if report.status != "draft" and not (report.status == "outline" and body.add_to_outline):
        raise Problem(409, "wrong-state", "A widget cannot be added now",
                      f"The report is in status {report.status}. Add widgets to an outline or draft.")
    section = section_target(report, body.section_id) if body.section_id else None
    if section and section.page_id != page.id:
        raise invalid([{"field": "section_id", "message": "Choose a section on the destination page."}])
    position = len(page.widgets)
    if body.after_widget_id is not None:
        anchor = next((at for at, widget in enumerate(page.widgets) if widget.id == body.after_widget_id), None)
        if anchor is None or section:
            raise invalid([{"field": "after_widget_id", "message": "Choose a widget on the destination page."}])
        position = anchor + 1

    def place(widget):
        page.widgets.insert(position, widget)
        for index, entry in enumerate(page.widgets):
            entry.position = index
        if section:
            add_to_section(section, widget)

    if body.type == "studio":
        if body.studio is None:
            raise invalid([{"field": "studio", "message": "Choose a widget type."}])
        widget = plan.widget("studio", body.title or "Widget", body.width, None)
        widget.content = studio_content(report, widget, body.studio)
        widget.state, widget.verified = "draft", {"n": 0, "m": 0}
        place(widget)
        db.touch(session, report)
        session.commit()
        return {"widget": widget, "job_id": None}
    if body.studio is not None:
        raise invalid([{"field": "studio", "message": "Use studio content with a studio widget."}])
    display = body.display
    if display and body.type != ("kpi" if display == "stats" else "chart"):
        raise invalid([{"field": "display", "message": "Choose a display supported by this widget type."}])
    if body.rich_text and not (body.by_hand and body.type == "narrative"):
        raise invalid([{"field": "rich_text", "message": "Rich text is an editable text widget."}])
    additional = body.additional_indicators
    if (display == "scatter" and len(additional) != 1) or (additional and display not in ("scatter", "stats")):
        raise invalid([{"field": "additional_indicators", "message": "A scatter plot needs two indicators. "
                        "A stats card takes up to four. Other widgets take one."}])
    chosen = body.indicator.model_dump() if body.indicator else next(iter(report.intake["indicators"]), None)
    if body.by_hand and body.type != "narrative":
        raise invalid([{"field": "type", "message": "Only a text can be written by hand."}])
    # A text written by hand needs no indicator. Anything a job fills does.
    if chosen is None and not body.by_hand:
        raise invalid([{"field": "indicator", "message": "The report names no indicator. Send one with the widget."}])
    references = [chosen, *(indicator.model_dump() for indicator in additional)] if chosen else []
    if len({(ref.get("source", "data360"), ref["database"], ref["id"]) for ref in references}) != len(references):
        raise invalid([{"field": "additional_indicators", "message": "Choose different indicators."}])
    scope = dict(report.intake)
    standalone = scope["report_type"] == "scratch" and not scope["economies"]
    if body.period:
        if not standalone or not 1800 <= body.period.from_ <= body.period.to <= 2200:
            raise invalid([{"field": "period", "message": "Choose a valid period for a widget in a blank report."}])
        scope["period"] = body.period.model_dump(by_alias=True)
    if body.economies is not None:
        choices = (all(re.fullmatch(r"[A-Z]{3}", code) for code in body.economies) if standalone
                   else set(body.economies) <= set(scope["economies"]))
        if len(set(body.economies)) != len(body.economies) or not choices:
            raise invalid([{"field": "economies", "message": "Choose distinct economies from this report."}])
        scope["economies"] = body.economies
    if not scope["economies"] and not body.by_hand:
        raise invalid([{"field": "economies", "message": "Enter an economy code for the data widget."}])
    if body.year is not None:
        if not scope["period"]["from"] <= body.year <= scope["period"]["to"]:
            raise invalid([{"field": "year", "message": "Choose a year from the report period."}])
        scope["period"] = {"from": body.year, "to": body.year}
    if display in ("pie", "map", "stats") and scope["period"]["from"] != scope["period"]["to"]:
        raise invalid([{"field": "year", "message": "Choose one year for this view."}])
    if (display == "pie" and len(scope["economies"]) < 2) or (display == "stats" and len(scope["economies"]) != 1):
        raise invalid([{"field": "economies", "message": "A pie needs at least two economies. A stats card uses one."}])
    if body.instruction and not body.by_hand:
        needs_model()
    try:
        # Any indicator the source has can be shown, also one the request did not name.
        about = None
        if chosen and display == "pie":
            about = sources.of(chosen).indicator(chosen["database"], chosen["id"])
            widget_data.check_pie(about, scope["economies"])
        shown = plan.target(scope, chosen, metadata=about) if chosen and (not body.by_hand or body.indicator) else None
        if shown and display:
            shown["display"] = display
            if additional:
                shown["additional_indicators"] = [plan.target(scope, ref.model_dump())["indicator"] for ref in additional]
    except Failure as error:
        if error.code in ("indicator-not-found", "source-not-found", "invalid-pie"):
            raise invalid([{"field": "indicator", "message": error.message}])
        raise Problem(502, "source-unavailable", "The data source gave no answer", error.message)
    widget = plan.widget(body.type, body.title or (plan.title(body.type, shown) if shown else "Text"), body.width,
                         None if body.type == "narrative" else shown)
    place(widget)
    if body.by_hand:
        widget.state, widget.content, widget.verified = "draft", {"blocks": []}, {"n": 0, "m": 0}
        if body.rich_text:
            widget.content["format"] = "richtext"
        report.updated_at = db.now()
        session.commit()
        return {"widget": widget, "job_id": None}
    if report.status == "outline":
        db.touch(session, report)
        session.commit()
        return {"widget": widget, "job_id": None}
    widget.state = "generating"
    return {"widget": widget, **start_job(session, request, report, "generate", 1, "draft", widget, body.instruction)}


@router.delete("/pages/{id}/widgets/{widget_id}", status_code=204)
def remove_widget(id: str, widget_id: str, user: Caller, session: db.Db) -> Response:
    """Takes a widget off its page for good. Hiding it, with a save of state hidden, keeps it."""
    widget, report = own_widget(session, user, widget_id)
    if widget.page_id != id:
        raise Problem(404, "not-found", "Widget not found", "The page has no widget with this ID.")
    editable(widget, report)
    for page in report.pages:
        for item in page.widgets:
            if item.type == "studio" and widget.id in item.content.get("targets", []):
                item.content = {**item.content, "targets": [target for target in item.content["targets"] if target != widget.id],
                                "offsets": {target: offset for target, offset in item.content.get("offsets", {}).items() if target != widget.id},
                                "selection": "" if item.content["selection"] == widget.id else item.content["selection"]}
                item.row_version += 1
    session.delete(widget)
    session.flush()
    session.expire(report)
    verifier.run(report)
    report.updated_at = db.now()
    session.commit()
    return Response(status_code=204)
