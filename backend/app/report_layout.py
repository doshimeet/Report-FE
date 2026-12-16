"""Read and save the report hierarchy, using the existing page and widget records."""

from typing import Annotated, Literal

from pydantic import Field, StringConstraints

from app import db, plan, verifier
from app.errors import Failure, invalid
from app.schemas import CanvasBox, Model, SectionLayout, StudioContent, TextContent

Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
PageId = Annotated[str, StringConstraints(pattern=r"^pg_[a-zA-Z0-9_-]+$", max_length=40)]
WidgetId = Annotated[str, StringConstraints(pattern=r"^wid_[a-zA-Z0-9_-]+$", max_length=40)]


class PageLayout(Model):
    id: PageId
    title: Title
    sections: list[SectionLayout] = Field(max_length=100)
    frame: CanvasBox | None = None


class WidgetEdit(Model):
    id: WidgetId
    type: Literal["narrative", "chart", "table", "kpi", "studio"]
    title: Title | None = None
    indicator: int | None = Field(default=None, ge=0)
    text: str | None = Field(default=None, max_length=18000)
    rich_text: TextContent | None = None
    studio: StudioContent | None = None
    finding: str | None = Field(default=None, max_length=3000)


class LayoutSave(Model):
    row_version: int
    title: Title
    pages: list[PageLayout] = Field(min_length=1, max_length=60)
    edits: list[WidgetEdit] = Field(default_factory=list, max_length=1000)


def is_section(widget: db.Widget) -> bool:
    return widget.type == "studio" and (widget.content or {}).get("kind") == "container"


def legacy_group(id: str, widgets: list[db.Widget], content: dict) -> dict:
    layout = {"row": "columns", "columns": "columns", "grid": "columns", "layered": "free"}.get(
        content.get("layout"), "stack")
    placements = []
    for index, widget in enumerate(widgets):
        width = {"third": 4, "half": 6, "full": 12}[widget.width]
        offset = content.get("offsets", {}).get(widget.id)
        x, y = (round(offset[0] / 60), offset[1]) if offset else (0, index * 240)
        placements.append({"id": widget.id, "x": min(12 - width, x), "y": y, "width": width,
                           "height": 280 if widget.type in ("chart", "table") else 168})
    return {"id": id, "title": "Group 1", "layout": layout, "widgets": placements}


def sections(page: db.Page) -> list[dict]:
    """Read the hierarchy. Give older reports stable sections and groups as they are read."""
    order = sorted(page.widgets, key=lambda widget: widget.position)
    by_id = {widget.id: widget for widget in order if not is_section(widget)}
    assigned, result = set(), []

    def section(id: str, title: str, groups: list[dict], hidden=False) -> dict:
        for group in groups:
            available = []
            for item in group["widgets"]:
                if item["id"] in by_id and item["id"] not in assigned:
                    assigned.add(item["id"])
                    available.append(item)
            group["widgets"] = available
        return {"id": id, "title": title, "groups": groups, "hidden": hidden}

    for widget in order:
        if not is_section(widget):
            continue
        content = widget.content or {}
        targets = [by_id[id] for id in content.get("targets", []) if id in by_id]
        saved = content.get("groups")
        groups = ([{**group} for group in saved] if saved else [legacy_group(f"grp_{widget.id}", targets, content)])
        result.append(section(widget.id, widget.title, groups, widget.state == "hidden") | {
            key: content[key] for key in ("box", "loose", "auto_fit", "appearance") if key in content
        })
    loose = [item for item in by_id.values() if item.id not in assigned]
    if loose:
        result.append(section(f"wid_{page.id}_main", page.title, [
            legacy_group(f"grp_{page.id}_main", loose, {"layout": "columns" if page.columns > 1 else "stack"})
        ]))
    return result


def problem(message: str):
    return invalid([{"field": "pages", "message": message}])


def apply(session, report: db.Report, body: LayoutSave) -> None:
    pages = {page.id: page for page in report.pages}
    items = {widget.id: widget for page in report.pages for widget in page.widgets}
    edits = {edit.id: edit for edit in body.edits}
    nested = [section for page in body.pages for section in page.sections]
    groups = [group for section in nested for group in section.groups]
    placed = [item for group in groups for item in group.widgets]
    ids = [page.id for page in body.pages] + [section.id for section in nested] + [g.id for g in groups] + [p.id for p in placed]
    if len(ids) != len(set(ids)) or len(edits) != len(body.edits):
        raise problem("Each page, section, group and widget must have a unique ID.")
    if set(edits) - {item.id for item in placed}:
        raise problem("Place each edited widget in a group.")
    for section in nested:
        if not section.id.startswith("wid_") or len(section.id) > 40 or (section.id in items and not is_section(items[section.id])):
            raise problem("Use a section ID for each section.")
    for item in placed:
        existing = items.get(item.id)
        edit = edits.get(item.id)
        if existing and (is_section(existing) or (edit and edit.type != existing.type)):
            raise problem("Keep the type of each saved widget.")
        if existing and (existing.state == "generating" or existing.proposal) and edit:
            raise problem("Wait until the widget job or proposal is complete.")
        if not existing and (not edit or not edit.title or (edit.type == "studio" and edit.studio is None)):
            raise problem("Supply a type and title for each new widget.")
        if edit and edit.studio is not None:
            if edit.type != "studio" or edit.studio.kind not in ("shape", "line-rule", "connector"):
                raise problem("Choose a shape, line, or arrow for this widget.")
            if existing and (existing.content or {}).get("kind") != edit.studio.kind:
                raise problem("Keep the kind of the saved widget.")
            if edit.studio.targets or edit.studio.offsets:
                raise problem("Shapes and lines are standalone widgets.")
    removed = set(items) - set(ids)
    if any(items[id].state == "generating" or items[id].proposal for id in removed):
        raise problem("Wait until the widget job or proposal is complete before removing it.")

    # Move relationships in memory first so SQLAlchemy does not delete a widget that moves to another page.
    assigned = {}
    for page_layout in body.pages:
        rows = []
        for section in page_layout.sections:
            container = items.get(section.id) or plan.widget("studio", section.title, "full", None)
            targets = [item.id for group in section.groups for item in group.widgets]
            content = container.content or StudioContent(kind="container").model_dump()
            revised = {**content, "targets": targets, "groups": [group.model_dump() for group in section.groups],
                       "layout": "columns" if section.groups[0].layout == "columns" else "stack",
                       "box": section.box.model_dump() if section.box else None, "loose": section.loose,
                       "auto_fit": section.auto_fit,
                       "appearance": section.appearance.model_dump(exclude_none=True) if section.appearance else None}
            state = "hidden" if section.hidden else "draft"
            if section.id in items and (container.title, container.state, container.content) != (section.title, state, revised):
                container.row_version += 1
            container.id, container.title, container.state, container.content = section.id, section.title, state, revised
            rows.append(container)
            for group in section.groups:
                for item in group.widgets:
                    widget = items.get(item.id)
                    edit = edits.get(item.id)
                    if widget is None:
                        widget = plan.widget(edit.type, edit.title, "full", None)
                        widget.id = item.id
                    widget.width = "third" if item.width <= 4 else "half" if item.width <= 6 else "full"
                    if edit:
                        apply_edit(report, widget, edit)
                        if item.id in items:
                            widget.row_version += 1
                    rows.append(widget)
        assigned[page_layout.id] = rows

    for page in report.pages:
        page.widgets = []
    ordered = []
    for position, layout in enumerate(body.pages):
        page = pages.get(layout.id) or db.Page(id=layout.id, columns=2)
        page.title, page.position, page.widgets = layout.title, position, assigned[layout.id]
        if layout.frame is None:
            page.placement = None
        elif page.placement is None:
            page.placement = db.PagePlacement(box=layout.frame.model_dump())
        else:
            page.placement.box = layout.frame.model_dump()
        for index, widget in enumerate(page.widgets):
            widget.position = index
        ordered.append(page)
    report.pages = ordered
    report.title, report.updated_at = body.title, db.now()
    verifier.run(report)
    session.flush()


def apply_edit(report: db.Report, widget: db.Widget, edit: WidgetEdit) -> None:
    if edit.title is not None:
        widget.title = edit.title
    if edit.studio is not None and widget.type == "studio":
        widget.content = edit.studio.model_dump()
        widget.state, widget.failure = "draft", None
    if edit.text is not None and widget.type == "narrative":
        widget.content = {"blocks": [{"type": "paragraph", "children": [{"text": part}]}
                                     for part in edit.text.split("\n\n")[:200] if part.strip()]}
        widget.state, widget.failure, widget.source_line = "draft", None, None
    if edit.rich_text is not None and widget.type == "narrative":
        claims = {row.id for row in report.claim_rows}
        content = edit.rich_text.model_dump(exclude_none=True)
        for block in content["blocks"]:
            for piece in block["children"]:
                if "claim" in piece and piece["claim"] not in claims:
                    raise problem("A number refers to a source outside this report.")
        widget.content = content
        widget.state, widget.failure = "draft", None
        # The text is now author content. Published refresh must preserve its formatting and wording.
        widget.content["author_edited"] = True
        if not any("claim" in piece for block in content["blocks"] for piece in block["children"]):
            widget.source_line = None
    if edit.finding is not None and widget.type in ("kpi", "table", "chart"):
        widget.insight = {"children": [{"text": edit.finding}], "origin": "hand"} if edit.finding else None
    if widget.type in ("kpi", "chart", "table") and (edit.indicator is not None or not widget.plan):
        indicators = report.intake["indicators"]
        index = edit.indicator if edit.indicator is not None else 0
        if index >= len(indicators) or not report.intake["economies"]:
            raise problem("Choose an indicator and geography in the report request.")
        reference = indicators[index]
        if widget.plan and all(widget.plan["indicator"].get(key) == reference.get(key) for key in ("id", "database", "source")):
            return
        previous = next((item.plan for page in report.pages for item in page.widgets
                         if item.plan and all(item.plan["indicator"].get(key) == reference.get(key)
                                              for key in ("id", "database", "source"))), None)
        try:
            widget.plan = ({key: previous[key] for key in ("indicator", "economies", "period", "unit", "query")
                            if key in previous} if previous else plan.target(report.intake, reference))
        except Failure as error:
            raise problem(error.message) from error
        widget.state, widget.content, widget.source_line, widget.failure = "planned", None, None, None
        if (widget.insight or {}).get("origin") != "hand":
            widget.insight = None
