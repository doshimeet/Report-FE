"""The export job: one version of a report as a PDF file in the file store, in the look of config/brand.json."""
from functools import lru_cache
from base64 import b64decode
from io import BytesIO
import json
from xml.sax.saxutils import escape, quoteattr

from reportlab.graphics.charts.barcharts import VerticalBarChart
from reportlab.graphics.charts.lineplots import LinePlot
from reportlab.graphics.charts.piecharts import Pie
from reportlab.graphics.shapes import Circle, Drawing, Ellipse, Line, Polygon, Rect, String
from reportlab.graphics.widgets.markers import makeMarker
from reportlab.lib.colors import HexColor, linearlyInterpolatedColor, white
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Image, KeepTogether, PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app import catalog, db, files, versions

# 0 leaves the text of the file readable, which the tests use: no compression and no font file.
COMPRESS = 1
MARGIN, BAR = 18 * mm, 14 * mm
WIDTH = A4[0] - 2 * MARGIN


def fonts() -> tuple[str, str]:
    """The regular and the bold font: the files of the brand when both are there, Helvetica otherwise."""
    brand = catalog.BRAND
    paths = [catalog.CONFIG / brand.fonts.regular, catalog.CONFIG / brand.fonts.bold]
    if not COMPRESS or not all(path.is_file() for path in paths):
        return "Helvetica", "Helvetica-Bold"
    for name, path in zip(("Brand", "Brand-Bold"), paths):
        pdfmetrics.registerFont(TTFont(name, str(path)))
    return "Brand", "Brand-Bold"


def look() -> dict[str, ParagraphStyle]:
    """The text styles. Sizes are the steps of the brand's scale for screens, as points on paper."""
    colors, (regular, bold) = catalog.BRAND.colors, fonts()
    text, heading, muted = HexColor(colors.text), HexColor(colors.heading), HexColor(colors.muted)

    def style(name, font, size, leading, color, **more):
        return ParagraphStyle(name, fontName=font, fontSize=size, leading=leading, textColor=color, **more)

    return {
        "title": style("title", bold, 18, 24, heading, spaceAfter=2),
        # A heading stays on the page of what it heads.
        "page": style("page", bold, 13.5, 18, heading, spaceBefore=10, spaceAfter=2, keepWithNext=1),
        "widget": style("widget", bold, 12, 18, heading, spaceBefore=4, spaceAfter=2, keepWithNext=1),
        "heading": style("heading", bold, 10.5, 15, heading, spaceBefore=4),
        "body": style("body", regular, 10.5, 15, text, spaceAfter=4),
        "caption": style("caption", regular, 9, 13, muted),
        "big": style("big", regular, 21, 27, heading),
        # Smaller than the scale goes, so that the seven columns of the evidence fit the page.
        "cell": style("cell", regular, 8, 10, text),
        "head": style("head", bold, 8, 10, heading),
        "head_right": style("head_right", bold, 8, 10, heading, alignment=2),
    }


def shown(number: dict) -> str:
    """A number as the file prints it. One that did not pass the check carries a star."""
    return number["display"] + ("" if number["verified"] else "*")


def words(children: list[dict]) -> str:
    return "".join(escape(piece["text"]) if "text" in piece else shown(piece) for piece in children)


def evidence_source(claim: dict) -> str:
    name, url = escape(claim["source"]["name"]), versions.source_url(claim)
    return f"<link href={quoteattr(url)}>{name}</link>" if url else name


def series_color(position: int) -> HexColor:
    chart = catalog.BRAND.colors.chart
    return HexColor(chart[position % len(chart)])


def picture(content: dict) -> Drawing:
    colors, (regular, _) = catalog.BRAND.colors, fonts()
    drawing = Drawing(170 * mm, 70 * mm)
    mode = content["chart_type"]
    series = content.get("series", [])
    periods = sorted({point["x"] for line in series for point in line["points"]})
    if mode == "bar":
        chart = VerticalBarChart()
        values = [{point["x"]: point["y"] for point in line["points"]} for line in series]
        chart.data = [[line.get(period) for period in periods] for line in values]
        chart.categoryAxis.categoryNames = periods
        # A bar is read by its length, so the bars start at zero.
        chart.valueAxis.valueMin = min(0, *(value for row in chart.data for value in row if value is not None))
        marks, across, up = chart.bars, chart.categoryAxis, chart.valueAxis
    else:
        chart = LinePlot()
        if mode == "scatter":
            chart.joinedLines = 0
            chart.data = [[(point["x"], point["y"]) for point in content["points"]]]
            chart.xValueAxis.labelTextFormat = compact_axis_number
        else:
            # A period that is not a year is placed by its position.
            place = {period: int(period) if period.isdigit() else position for position, period in enumerate(periods)}
            chart.data = [[(place[point["x"]], point["y"]) for point in line["points"]] for line in series]
            chart.xValueAxis.valueSteps = sorted(place.values())
            chart.xValueAxis.labelTextFormat = "%d"
            if mode == "area":
                values = [value for row in chart.data for _, value in row]
                if min(values) > 0:
                    chart.yValueAxis.valueMin = 0
                elif max(values) < 0:
                    chart.yValueAxis.valueMax = 0
        marks, across, up = chart.lines, chart.xValueAxis, chart.yValueAxis
    chart.x, chart.y, chart.width, chart.height = 20 * mm, 8 * mm, 140 * mm, 55 * mm
    for position in range(len(chart.data)):
        line = marks[position]
        line.strokeColor = line.fillColor = series_color(position)
        line.strokeWidth = 0 if mode == "bar" else 1.5
        if mode == "area":
            line.inFill = 2
            line.fillColor = linearlyInterpolatedColor(white, series_color(position), 0, 1, 0.22)
        if mode == "scatter":
            line.symbol = makeMarker("FilledCircle", size=4, fillColor=series_color(position))
    for axis in (across, up):
        axis.strokeColor = HexColor(colors.chart_grid)
        axis.labels.fontName, axis.labels.fontSize, axis.labels.fillColor = regular, 8, HexColor(colors.chart_text)
    up.visibleGrid, up.gridStrokeColor, up.gridStrokeDashArray = True, HexColor(colors.chart_grid), (2, 2)
    up.labelTextFormat = lambda value: f"{value:,.0f}" if abs(value) >= 1000 else f"{value:g}"
    drawing.add(chart)
    return drawing


def compact_axis_number(value: float) -> str:
    return f"{value:.3g}" if abs(value) > 100_000 else f"{value:,.0f}" if abs(value) >= 1_000 else f"{value:g}"


def pie_picture(content: dict) -> Drawing:
    drawing = Drawing(170 * mm, 62 * mm)
    pie = Pie()
    pie.x, pie.y, pie.width, pie.height = 48 * mm, 5 * mm, 74 * mm, 52 * mm
    pie.data = [item["number"] for item in content["items"]]
    for index, _ in enumerate(content["items"]):
        pie.slices[index].fillColor = series_color(index)
        pie.slices[index].strokeColor = white
    drawing.add(pie)
    return drawing


@lru_cache(maxsize=1)
def map_tiles() -> list[list[str]]:
    """The Studio economy grid, used for the country map in the PDF."""
    return json.loads((catalog.CONFIG / "map-tiles.json").read_text(encoding="utf-8"))


def map_picture(content: dict) -> Drawing:
    rows = map_tiles()
    by_code = {item["economy"]: item for item in content["items"]}
    lower = min(item["number"] for item in by_code.values())
    upper = max(item["number"] for item in by_code.values())
    columns = max(map(len, rows))
    size = min((170 * mm) / columns, (65 * mm) / len(rows))
    drawing = Drawing(170 * mm, len(rows) * size)
    start = (drawing.width - columns * size) / 2
    dark = series_color(0)
    pale = linearlyInterpolatedColor(white, dark, 0, 1, 0.22)
    for row, codes in enumerate(rows):
        for column, code in enumerate(codes):
            if not code:
                continue
            x, y = start + column * size, (len(rows) - row - 1) * size
            item = by_code.get(code)
            shade = (item["number"] - lower) / (upper - lower) if item and upper != lower else 1
            shade = int(shade * 4) / 4
            color = linearlyInterpolatedColor(pale, dark, 0, 1, shade) if item else HexColor("#e5ebf1")
            drawing.add(Rect(x, y, size - 0.8, size - 0.8, strokeColor=None, fillColor=color))
            if item:
                drawing.add(String(x + size / 2, y + size / 2 - 1.8, code, textAnchor="middle", fontSize=5.5,
                                   fillColor=white if shade >= 0.55 else HexColor("#102436")))
    return drawing


def text_block(block: dict, styles: dict) -> Paragraph:
    kind, text = block["type"], words(block["children"])
    if kind in ("bullets", "numbered"):
        text = "<br/>".join(f"{'•' if kind == 'bullets' else str(index) + '.'} {line}"
                             for index, line in enumerate(text.splitlines(), 1) if line.strip())
    elif kind == "quote":
        text = f"<i>{text}</i>"
    else:
        text = text.replace("\n", "<br/>")
    return Paragraph(text, styles["heading" if kind.startswith("heading") else "body"])


def table(rows: list[list], styles: dict, right: tuple = (), **more) -> Table:
    """A table with the header of the brand. right are the columns that hold numbers."""
    colors = catalog.BRAND.colors
    rows = [[Paragraph(escape(str(label)), styles["head_right" if column in right else "head"])
             for column, label in enumerate(rows[0])], *rows[1:]]
    style = [("LINEBELOW", (0, 0), (-1, -1), 0.5, HexColor(colors.line)),
             ("BACKGROUND", (0, 0), (-1, 0), HexColor(colors.table_head)),
             ("FONTNAME", (0, 1), (-1, -1), styles["cell"].fontName), ("FONTSIZE", (0, 1), (-1, -1), 8),
             ("TEXTCOLOR", (0, 1), (-1, -1), HexColor(colors.text)), ("VALIGN", (0, 0), (-1, -1), "TOP")]
    style += [("ALIGN", (column, 1), (column, -1), "RIGHT") for column in right]
    return Table(rows, style=TableStyle(style), hAlign="LEFT", repeatRows=1, **more)


def note(text: str, styles: dict) -> Table:
    """The insight of a widget, set apart from what the source says."""
    colors = catalog.BRAND.colors
    return Table([[Paragraph(text, styles["body"])]], colWidths=[WIDTH], style=TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), HexColor(colors.note_fill)),
        ("LINEBEFORE", (0, 0), (0, -1), 2, HexColor(colors.note_line)),
        ("LEFTPADDING", (0, 0), (-1, -1), 8), ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 2)]))


def studio_kind(widget: dict) -> str | None:
    return widget["content"]["kind"] if widget["type"] == "studio" else None


def filtered(widget: dict, controls: list[dict], economies: dict) -> dict:
    content = widget["content"]
    for control in controls:
        wanted = control["selection"].casefold()
        if not wanted or widget["id"] not in control["targets"]:
            continue
        period = control["field"] == "period"

        def matches(*values):
            return any(str(value).casefold() == wanted for value in values)

        if widget["type"] == "table":
            content = content | {"rows": [row for row in content["rows"] if (matches(row["period"]) if period else
                matches(row["economy"], economies.get(row["value"]["claim"], {}).get("code")))]}
        elif widget["type"] == "kpi":
            content = content | {"items": [item for item in content["items"] if
                (matches(item["period"]) if period else matches(*economies.get(item["value"]["claim"], {}).values()))]}
        elif widget["type"] == "chart":
            if "series" in content:
                series = ([line | {"points": [point for point in line["points"] if matches(point["x"])]}
                           for line in content["series"]] if period else
                          [line for line in content["series"] if matches(line["name"], line.get("economy"))])
                content = content | {"series": [line for line in series if line["points"]]}
            else:
                key = "points" if content["chart_type"] == "scatter" else "items"
                content = content | {key: [item for item in content[key] if
                    (matches(item["period"]) if period else matches(item["economy"], item["name"]))]}
    return widget | {"content": content}


def studio_body(content: dict, styles: dict, widgets: dict, grouped: set) -> list:
    kind = content["kind"]
    text, label = content["body"], content["label"]
    color = HexColor(content["color"])
    background = content["background"] and HexColor(content["background"])
    style = ParagraphStyle("studio", parent=styles["body"], fontSize=content["font_size"] * 0.75,
                           leading=content["font_size"], textColor=color, backColor=background,
                           alignment={"left": 0, "center": 1, "right": 2}[content["align"]])

    def paragraph(value, line_style=style):
        return Paragraph(escape(value).replace("\n", "<br/>"), line_style)

    flow = []
    if kind in ("container", "view-switcher"):
        children = [widgets[key] for key in content["targets"] if key in widgets]
        if kind == "view-switcher":
            children = [next((child for child in children if child["id"] == content["selection"]), children[0])] if children else []
        for child in children:
            flow += widget_flow(child, styles, widgets, grouped)
    elif kind in ("image", "video", "audio", "link"):
        if content["image"]:
            file = BytesIO(b64decode(content["image"].split(",", 1)[1]))
            wide, tall = ImageReader(file).getSize()
            scale = min(WIDTH / wide, (70 * mm) / tall, 1)
            flow.append(Image(file, width=wide * scale, height=tall * scale, hAlign=content["align"].upper()))
        if content["url"]:
            flow.append(Paragraph(f'<link href={quoteattr(content["url"])}>{escape(label or f"Open {kind}")}</link>', style))
        flow += [paragraph(part) for part in (content["credit"], text) if part]
    elif kind in ("manual-table", "manual-chart"):
        rows = [line.split("\t")[:12] for line in text.splitlines() if line.strip()][:200]
        if rows:
            columns = max(map(len, rows))
            rows = [row + [""] * (columns - len(row)) for row in rows]
            if kind == "manual-chart" and columns >= 2:
                points = []
                for name, raw, *_ in rows:
                    try:
                        number = float(raw)
                        if -1e100 < number < 1e100:
                            points.append((name, number))
                    except ValueError:
                        continue
                if points:
                    series = {"chart_type": content["variant"] if content["variant"] in ("line", "area") else "bar",
                              "series": [{"name": "Values", "points": [{"x": x, "y": y} for x, y in points]}]}
                    flow.append(picture(series))
                rows = [["Label", "Value"], *[list(point) for point in points]]
                columns = 2
            flow.append(table([rows[0], *[[paragraph(str(cell), styles["cell"]) for cell in row] for row in rows[1:]]],
                              styles, colWidths=[WIDTH / columns] * columns))
    elif kind in ("shape", "icon", "line-rule", "connector"):
        drawing = Drawing(210, 70)
        look = {"strokeColor": color, "strokeWidth": content["stroke"], "fillColor": background}
        variant = content["variant"]
        if kind in ("line-rule", "connector") or variant == "arrow":
            end = 53 if kind == "connector" else 35
            drawing.add(Line(10, 20 if kind == "connector" else 35, 200, end, strokeColor=color, strokeWidth=content["stroke"]))
            if kind == "connector" or variant == "arrow":
                drawing.add(Polygon([200, end, 186, end + 5, 188, end - 6], fillColor=color, strokeColor=color))
        elif variant == "ellipse":
            drawing.add(Ellipse(105, 35, 90, 25, **look))
        elif variant == "circle":
            drawing.add(Circle(35, 35, 23, **look))
        elif variant == "diamond":
            drawing.add(Polygon([105, 62, 192, 35, 105, 8, 18, 35], **look))
        elif variant == "triangle":
            drawing.add(Polygon([105, 62, 192, 8, 18, 8], **look))
        elif variant == "check":
            drawing.add(Line(18, 30, 29, 19, strokeColor=color, strokeWidth=content["stroke"]))
            drawing.add(Line(29, 19, 56, 52, strokeColor=color, strokeWidth=content["stroke"]))
        elif kind == "icon" and variant != "square":
            drawing.add(Polygon([35, 62, 42, 43, 62, 43, 46, 30, 52, 10, 35, 22, 18, 10, 24, 30, 8, 43, 28, 43], **look))
        else:
            drawing.add(Rect(12, 10, 50 if kind == "icon" else 180, 50, **look))
        flow = [drawing, *([paragraph(label)] if label else [])]
    elif kind == "contents":
        titles = [item["title"] for item in widgets.values() if item["id"] not in grouped
                  and studio_kind(item) not in ("contents", "page-break")]
        flow = [paragraph(f"{place}. {title}") for place, title in enumerate(titles, 1)]
    elif kind == "sources":
        citations = dict.fromkeys([*text.splitlines(), *(item["source_line"] for item in widgets.values())])
        flow = [paragraph(source, styles["caption"]) for source in citations if source]
    elif kind == "filter":
        flow = [paragraph(f"{label or content['field'].capitalize()}: {content['selection'] or 'All'}")]
    else:
        flow = [paragraph(part) for part in (text, label) if part]
    if content["caption"]:
        flow.append(paragraph(content["caption"], styles["caption"]))
    return flow


def body(widget: dict, styles: dict) -> list:
    """What one widget puts on the page."""
    content, type = widget["content"], widget["type"]
    if any(key in content and not content[key] for key in ("items", "series", "points", "rows")):
        return [Paragraph("No data for the selected view.", styles["caption"])]
    if type == "kpi":
        return [part for item in content["items"]
                for part in (Paragraph(shown(item["value"]), styles["big"]),
                             Paragraph(escape(f"{item['label']}, {item['unit']}"), styles["caption"]))]
    if type == "narrative":
        return [text_block(block, styles) for block in content["blocks"]]
    if type == "chart":
        mode = content["chart_type"]
        if mode in ("map", "pie"):
            axis = content["y"]
            rows = [["Economy", "Period", axis["title"]]]
            rows += [[item["name"], item["period"], shown(item["value"])] for item in content["items"]]
            caption = ("Shares of the total for the selected economies" if mode == "pie" else axis["title"])
            gap = content.get("missing", [])
            if gap:
                caption += f". No data for {', '.join(gap)}."
            return [(pie_picture if mode == "pie" else map_picture)(content), Paragraph(escape(caption), styles["caption"]),
                    table(rows, styles, (2,))]
        if mode == "scatter":
            axes = f"Horizontal axis: {content['x']['title']}. Vertical axis: {content['y']['title']}."
            if content["unmatched"]:
                axes += f" {content['unmatched']} observations had no matching value."
            return [picture(content), Paragraph(escape(axes), styles["caption"])]
        # Each name is in the color of its line, so the chart needs no legend.
        named = ", ".join(f'<font color="#{series_color(position).hexval()[2:]}">{escape(line["name"])}</font>'
                          for position, line in enumerate(content["series"]))
        return [picture(content), Paragraph(f"{escape(content['y']['title'])}: {named}", styles["caption"])]
    columns = content["columns"]
    rows = [[column["label"] for column in columns]]
    rows += [[shown(row[column["key"]]) if isinstance(row[column["key"]], dict) else row[column["key"]]
              for column in columns] for row in content["rows"]]
    numbers = tuple(position for position, column in enumerate(columns)
                    if any(isinstance(row[column["key"]], dict) for row in content["rows"]))
    return [table(rows, styles, numbers)]


def widget_flow(widget: dict, styles: dict, widgets: dict, grouped: set) -> list:
    if studio_kind(widget) == "page-break":
        return [PageBreak()]
    result = [Paragraph(escape(widget["title"]), styles["widget"])]
    result += studio_body(widget["content"], styles, widgets, grouped) if widget["type"] == "studio" else body(widget, styles)
    foot = [Spacer(1, 2 * mm), note(words(widget["insight"]["children"]), styles)] if widget["insight"] else []
    if widget["source_line"]:
        foot.append(Paragraph(escape(widget["source_line"]), styles["caption"]))
    return [*result, KeepTogether(foot), Spacer(1, 4 * mm)]


def frame(foot: str):
    """Draws what every page carries: the bar with the name, and the foot with the number of the page."""
    brand, (regular, bold) = catalog.BRAND, fonts()
    logo = catalog.CONFIG / brand.logo

    def draw(canvas, doc):
        width, height = A4
        canvas.saveState()
        canvas.setFillColor(HexColor(brand.colors.bar))
        canvas.rect(0, height - BAR, width, BAR, stroke=0, fill=1)
        left = MARGIN
        if logo.is_file():
            # Half the height of the bar, so the logo keeps clear space of half its own height.
            image, tall = ImageReader(str(logo)), BAR / 2
            wide = tall * image.getSize()[0] / image.getSize()[1]
            canvas.drawImage(image, left, height - BAR + (BAR - tall) / 2, width=wide, height=tall, mask="auto")
            left += wide + tall / 2
        canvas.setFillColor(white)
        canvas.setFont(bold, 10.5)
        canvas.drawString(left, height - BAR / 2 - 3.7, brand.name)
        canvas.setStrokeColor(HexColor(brand.colors.line))
        canvas.setLineWidth(0.5)
        canvas.line(MARGIN, 14 * mm, width - MARGIN, 14 * mm)
        canvas.setFillColor(HexColor(brand.colors.muted))
        canvas.setFont(regular, 8)
        canvas.drawString(MARGIN, 9.5 * mm, foot)
        canvas.drawRightString(width - MARGIN, 9.5 * mm, f"Page {doc.page}")
        canvas.restoreState()

    return draw


def render(version: db.Version) -> bytes:
    """The version as a PDF: every widget on show, then the evidence behind each number."""
    report, claims, styles = version.snapshot["report"], version.snapshot["claims"], look()
    count = report["verified"] or {"n": 0, "m": 0}
    stamp = f"Version {version.number}, {version.created_at:%Y-%m-%d}"
    flow = [Paragraph(escape(report["title"]), styles["title"]),
            Paragraph(escape(f"{report['owner']['name']}. {stamp}. {count['n']} of {count['m']} numbers verified "
                             "against their source."), styles["caption"])]
    widgets = {widget["id"]: widget for page in report["pages"] for widget in page["widgets"]
               if widget["content"] is not None and widget["state"] != "hidden"}
    controls = [widget["content"] for widget in widgets.values() if studio_kind(widget) == "filter"]
    if controls:
        economies = {claim["id"]: claim["economy"] for claim in claims}
        widgets = {id: filtered(widget, controls, economies) for id, widget in widgets.items()}
    grouped = {id for widget in widgets.values() if studio_kind(widget) in ("container", "view-switcher")
               for id in widget["content"]["targets"]}
    for page in report["pages"]:
        on_show = [widgets[widget["id"]] for widget in page["widgets"] if widget["id"] in widgets and widget["id"] not in grouped]
        if on_show:
            flow.append(Paragraph(escape(page["title"]), styles["page"]))
        for widget in on_show:
            flow += widget_flow(widget, styles, widgets, grouped)
    if count["n"] < count["m"]:
        flow.append(Paragraph("* A number with a star does not match its source. A number typed into the text by hand "
                              "has no source and counts as not verified.", styles["caption"]))
    flow.append(Paragraph("Evidence", styles["page"]))
    rows = [["Value", "Indicator", "Economy", "Period", "Source", "Retrieved", "Fingerprint"]]
    rows += [[claim["value"], Paragraph(escape(claim["indicator"]["name"]), styles["cell"]),
              claim["economy"]["name"],
              claim["period"], Paragraph(evidence_source(claim), styles["cell"]), claim["retrieved_at"][:10],
              claim["fingerprint"][7:15]] for claim in sorted(claims, key=lambda claim: (
                  claim["indicator"]["id"], claim["economy"]["code"], claim["period"]))]
    flow.append(table(rows, styles, (0,), colWidths=[22 * mm, 44 * mm, 24 * mm, 14 * mm, 28 * mm, 20 * mm, 22 * mm]))
    file, draw = BytesIO(), frame(catalog.BRAND.footer or f"{report['title'][:90]}. {stamp}.")
    SimpleDocTemplate(file, pagesize=A4, title=report["title"], author=report["owner"]["name"],
                      pageCompression=COMPRESS, leftMargin=MARGIN, rightMargin=MARGIN, topMargin=BAR + 10 * mm,
                      bottomMargin=20 * mm).build(flow, onFirstPage=draw, onLaterPages=draw)
    return file.getvalue()


def apply(session, report: db.Report, job: db.Job) -> None:
    export = session.get(db.Export, job.export_id)
    data = render(session.get(db.Version, export.version_id))
    files.put(export.name, data)
    export.status, export.size, job.done = "ready", len(data), 1
