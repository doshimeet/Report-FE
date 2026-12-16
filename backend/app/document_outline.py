"""Lay out a new report with editable title, summary and evidence widgets."""

from app import catalog, db, plan
from app.schemas import CanvasBox, GroupLayout, Placement, StudioContent, TextContent

WIDTH, HEIGHT = 794, 1123
MARGIN, GAP = 64, 16
BODY = WIDTH - 2 * MARGIN
INK, ACCENT, QUIET = "#002244", "#009fda", "#465e72"


def text(title, value, size, *, kind="paragraph", color=INK, bold=False):
    widget = plan.widget("narrative", title, "full", None)
    widget.state = "draft"
    widget.content = TextContent.model_validate({"format": "richtext", "blocks": [{
        "type": kind, "children": [{"text": value, "style": {"size": size, "color": color, "bold": bold}}],
    }]}).model_dump(exclude_none=True)
    return widget


def rule():
    widget = plan.widget("studio", "Accent line", "full", None)
    widget.state = "draft"
    widget.content = StudioContent(kind="line-rule", color=ACCENT, stroke=3).model_dump()
    return widget


class Sheet:
    """Arrange rows of widgets within the page margins."""

    def __init__(self, title, page=None):
        self.page = page or db.Page(id=db.new_id("pg"))
        self.page.title, self.page.columns = title[:200], 1
        self.y = MARGIN

    def section(self, title, rows):
        container = plan.widget("studio", title, "full", None)
        container.state = "draft"
        group_y, members, placements = 0, [], []
        for row in rows:
            cell_width = (BODY - GAP * (len(row) - 1)) // len(row)
            for index, (widget, height) in enumerate(row):
                widget.width = {1: "full", 2: "half", 3: "third"}[len(row)]
                placements.append(Placement(
                    id=widget.id, width=12 // len(row), height=max(96, height),
                    box=CanvasBox(x=index * (cell_width + GAP), y=group_y, width=cell_width, height=height),
                    appearance={"padding": 0, "show_title": False},
                ))
                members.append(widget)
            group_y += max(height for _, height in row) + GAP
        height = group_y - GAP
        group = GroupLayout(id=f"grp_{container.id}", title=title, layout="free", widgets=placements,
                            box=CanvasBox(x=0, y=0, width=BODY, height=height))
        container.content = StudioContent(kind="container", targets=[widget.id for widget in members]).model_dump() | {
            "groups": [group.model_dump(exclude_none=True)],
            "box": CanvasBox(x=MARGIN, y=self.y, width=BODY, height=height).model_dump(),
            "appearance": {"padding": 0},
        }
        self.page.widgets.extend([container, *members])
        self.y += height + 32


def scope_label(intake):
    period = intake["period"]
    years = str(period["from"]) if period["from"] == period["to"] else f"{period['from']}–{period['to']}"
    economies = intake["economies"]
    locations = ", ".join(economies[:5]) + (" and others" if len(economies) > 5 else "")
    return f"{locations}  ·  {years}" if locations else years


def key_figures(sheet, figures):
    sheet.section("Key indicators", [
        [(text("Key indicators", "Key indicators", 21, kind="heading2", bold=True), 34)],
        [(text(f"{widget.title} label", widget.title, 14, color=QUIET, bold=True), 55) for widget in figures],
        [(widget, 100) for widget in figures],
    ])


def apply(report: db.Report):
    """Use the planned subjects and queries. Put their presentation in the saved outline."""
    planned = [(page, [widget for widget in page.widgets if widget.type != "studio"]) for page in report.pages]
    members = [widget for _, widgets in planned for widget in widgets]
    if not members:
        return
    for page, _ in planned:
        page.widgets = []

    intake = report.intake
    request_title = intake["request"][:80]
    indicator = next((widget.plan["indicator"].get("name") for widget in members if widget.plan), None)
    cover = (indicator.split(" (")[0] if indicator and len(intake["indicators"]) == 1 and report.title == request_title
             else report.title)
    format_name = next((kind.name for kind in catalog.REPORT_TYPES if kind.id == intake["report_type"]), "Report")
    summary = [widget for widget in members if widget.type == "narrative"]
    figures = [widget for widget in members if widget.type == "kpi"]
    opening = Sheet("Executive summary" if summary else "Report overview")
    opening.section("Report title", [
        [(rule(), 32)],
        [(text("Report title", cover, 40, kind="heading1", bold=True), 116 if len(cover) > 50 else 64)],
        [(text("Report scope", f"{format_name}  ·  {scope_label(intake)}", 16, color=QUIET), 48)],
    ])
    if summary:
        opening.section("Executive summary", [
            [(text("Executive summary heading", "Executive summary", 24, kind="heading2", bold=True), 36)],
            [(summary[0], 230)],
        ])
    if figures:
        key_figures(opening, figures[:3])
    pages = [opening.page]

    for index in range(3, len(figures), 9):
        sheet = Sheet("Key indicators")
        for row in range(index, min(index + 9, len(figures)), 3):
            key_figures(sheet, figures[row:row + 3])
        pages.append(sheet.page)

    for narrative in summary[1:]:
        sheet = Sheet(narrative.title)
        sheet.section(narrative.title, [
            [(text("Section heading", narrative.title, 27, kind="heading1", bold=True), 72)],
            [(narrative, 650)],
        ])
        pages.append(sheet.page)

    counts = {"chart": 0, "table": 0}
    for original, widgets in planned:
        evidence = [widget for widget in widgets if widget.type in counts]
        heading = "Evidence" if original.title == "Overview" else original.title
        for index in range(0, len(evidence), 2):
            sheet = Sheet(heading, original if index == 0 else None)
            sheet.section("Section heading", [
                [(text("Section heading", heading, 27, kind="heading1", bold=True), 60)],
            ])
            for widget in evidence[index:index + 2]:
                counts[widget.type] += 1
                label = f"{'Figure' if widget.type == 'chart' else 'Table'} {counts[widget.type]}"
                sheet.section(label, [
                    [(text(f"{label} heading", f"{label}. {widget.title}", 16, kind="heading2", bold=True), 60)],
                    [(widget, 260 if widget.type == "chart" else 316)],
                ])
            pages.append(sheet.page)
    for index, page in enumerate(pages):
        page.position = index
        for position, widget in enumerate(page.widgets):
            widget.position = position
    report.pages = pages
