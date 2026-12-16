"""The plan job: proposes the pages and widgets of a report from its intake."""
from app import catalog, data360, db, sources
from app.errors import Failure


def widget(type: str, title: str, width: str, target: dict | None) -> db.Widget:
    return db.Widget(id=db.new_id("wid"), type=type, title=title[:200], state="planned", width=width, row_version=1,
                     schema_version=1, plan=target)


def target(intake: dict, chosen: dict, *, metadata: dict | None = None) -> dict:
    """What a data widget shows: one indicator of the request, for its economies and years."""
    about = metadata if metadata is not None else sources.of(chosen).indicator(chosen["database"], chosen["id"])
    indicator, period, economies = {**chosen, "name": about["name"]}, intake["period"], intake["economies"]
    result = {"indicator": indicator, "economies": economies, "period": period, "unit": about.get("measurement_unit")}
    if chosen.get("source", "data360") == "data360":
        result["query"] = {"tool": "data360_get_data", "arguments": data360.asked(
            chosen["database"], chosen["id"], economies, period["from"], period["to"])}
    return result


def title(type: str, shown: dict) -> str:
    short, first, last = shown["indicator"]["name"].split(" (")[0], shown["period"]["from"], shown["period"]["to"]
    return {"kpi": f"{short} in {last}", "narrative": f"{short} since {first}", "chart": f"{short}, {first} to {last}",
            "table": f"{short} by year"}[type]


def set_outline(report: db.Report, pages: list[db.Page]) -> None:
    """Keep one automatically planned chart per series in the report's confirmed scope."""
    chart_series = set()
    outline = []
    for page in pages:
        widgets = []
        for widget in page.widgets:
            if widget.type == "chart":
                series = widget.plan["indicator"]
                key = (series.get("source", "data360"), series["database"], series["id"])
                if key in chart_series:
                    continue
                chart_series.add(key)
            widget.position = len(widgets)
            widgets.append(widget)
        if page.widgets and not widgets:
            continue
        page.widgets = widgets
        page.position = len(outline)
        outline.append(page)
    report.pages = outline


def apply(report: db.Report) -> None:
    """Replaces the pages of the report with the pages of its report type.

    A key figure, a chart or a table of the type is made once for each indicator of the request. A text is written
    from every claim of the report, so a page holds it once.
    """
    intake = report.intake
    kind = next((kind for kind in catalog.REPORT_TYPES if kind.id == intake["report_type"]), None)
    if kind is None:
        raise Failure("report-type-not-found", "The report type of this report is no longer in the configuration.")
    if not intake["indicators"] and any(page.widgets for page in kind.pages):
        raise Failure("no-indicator", "The request names no indicator. Pick at least one.")
    shown = [target(intake, chosen) for chosen in intake["indicators"]]
    pages = []
    for page in kind.pages:
        widgets = [widget(planned.type, title(planned.type, one), planned.width,
                          None if planned.type == "narrative" else one)
                   for number, one in enumerate(shown) for planned in page.widgets
                   if planned.type != "narrative" or number == 0]
        pages.append(db.Page(id=db.new_id("pg"), title=page.title, columns=page.columns, widgets=widgets))
    set_outline(report, pages)
