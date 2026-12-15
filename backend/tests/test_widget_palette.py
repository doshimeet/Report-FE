"""Keep live widget bindings, claims and exports on the same report contract."""
import hashlib
from base64 import b64encode
from io import BytesIO

import pytest
from PIL import Image

from app import data360, db, export

POPULATION = {"database": "WB_WDI", "id": "WB_WDI_SP_POP_TOTL"}


def test_studio_widgets_persist_group_and_export(client, comparison, run_jobs, monkeypatch):
    report, _ = comparison
    report_id, page = report["id"], report["pages"][0]
    icon_file = BytesIO()
    Image.new("RGB", (16, 12), "navy").save(icon_file, "PNG")
    image = "data:image/png;base64," + b64encode(icon_file.getvalue()).decode()
    configs = {
        "image": {"image": image, "caption": "Image caption"},
        "video": {"url": "https://example.com/video.mp4", "body": "Video transcript"},
        "audio": {"url": "https://example.com/audio.mp3", "body": "Audio transcript"},
        "value": {"body": "One million", "label": "People"},
        "manual-table": {"body": "Name\tAmount\nAlpha\t42"},
        "manual-chart": {"body": "Alpha\t42\nBeta\t11", "variant": "bar"},
        "shape": {"variant": "ellipse", "label": "Oval label", "background": "#f0f1f2"},
        "icon": {"variant": "check"},
        "line-rule": {}, "connector": {}, "container": {"layout": "columns"}, "page-break": {},
        "contents": {}, "footnote": {"body": "A study note"}, "sources": {"body": "Editorial source"},
        "filter": {"field": "period", "body": "2022\n2023", "selection": "2023"},
        "link": {"url": "https://example.com/info", "label": "Further reading"}, "view-switcher": {},
    }
    widgets = {}
    for kind, config in configs.items():
        response = client.post("/widgets", json={"page_id": page["id"], "type": "studio", "title": kind.title(),
            "add_to_outline": True, "studio": {"kind": kind, **config}})
        assert response.status_code == 201, response.json()
        widgets[kind] = response.json()["widget"]
        assert response.json()["job_id"] is None and widgets[kind]["state"] == "draft"

    def edit(kind, **patch):
        widget = widgets[kind]
        response = client.patch(f"/widgets/{widget['id']}/draft", json={"row_version": widget["row_version"],
            "content": widget["content"] | patch})
        if response.status_code == 200:
            widgets[kind] = response.json()
        return response

    assert edit("link", url="javascript:alert(1)").status_code == 422
    assert edit("container", targets=[widgets["view-switcher"]["id"]]).status_code == 422
    assert edit("container", targets=[widgets["image"]["id"], widgets["value"]["id"]], padding=20,
                first_column=65, offsets={widgets["value"]["id"]: [15, 10]}).status_code == 200
    assert edit("view-switcher", targets=[widgets["image"]["id"]]).status_code == 422
    assert edit("view-switcher", targets=[widgets["icon"]["id"], widgets["shape"]["id"]],
                selection=widgets["shape"]["id"]).status_code == 200
    chart = next(item for item in page["widgets"] if item["type"] == "chart")
    assert edit("filter", targets=[chart["id"]]).status_code == 200
    assert client.post(f"/reports/{report_id}/generate").status_code == 202
    run_jobs()
    draft = client.get(f"/reports/{report_id}").json()
    stored = {item["id"]: item for page in draft["pages"] for item in page["widgets"]}
    assert stored[widgets["container"]["id"]]["content"]["padding"] == 20
    assert stored[widgets["container"]["id"]]["content"]["first_column"] == 65
    assert stored[widgets["image"]["id"]]["content"]["image"] == image
    final = client.post(f"/reports/{report_id}/finalise")
    assert final.status_code < 300, final.json()
    monkeypatch.setattr(export, "COMPRESS", 0)
    job = client.post(f"/versions/{final.json()['id']}/exports").json()
    run_jobs()
    pdf = client.get(f"/exports/{job['export_id']}/download")
    assert pdf.status_code == 200 and pdf.content.startswith(b"%PDF")
    for part in (b"Image caption", b"One million", b"Alpha", b"Oval label", b"Audio transcript", b"Video transcript",
                 b"A study note", b"Editorial source", b"Further reading", b"https://example.com/info"):
        assert part in pdf.content


def test_blank_report_accepts_widgets_without_a_report_data_scope(client, comparison, run_jobs):
    _, indicator = comparison
    blank = client.post("/reports/blank")
    assert blank.status_code == 201, blank.json()
    report = blank.json()
    assert report["status"] == "draft" and report["intake"]["economies"] == []
    page = report["pages"][0]["id"]
    assert client.post("/widgets", json={"page_id": page, "type": "studio", "studio": {"kind": "image"}}).status_code == 201
    binding = client.post("/widgets", json={"page_id": page, "type": "chart", "indicator": indicator,
        "economies": ["RWA"], "period": {"from": 2019, "to": 2021}, "display": "line"})
    assert binding.status_code == 201, binding.json()
    run_jobs()
    chart = client.get(f"/widgets/{binding.json()['widget']['id']}/draft").json()
    assert chart["state"] == "draft", chart
    assert chart["verified"] == {"n": 3, "m": 3}


def test_move_widget_between_sections_updates_both_sections_together(client):
    report = client.post("/reports/blank").json()
    page = report["pages"][0]
    first = page["widgets"][0]["id"]

    def add(kind, section=None):
        response = client.post("/widgets", json={"page_id": page["id"], "type": "studio",
            "studio": {"kind": kind}, "section_id": section})
        assert response.status_code == 201, response.json()
        return response.json()["widget"]["id"]

    second, third = add("container"), add("container")
    moving, first_sibling = add("footnote", first), add("link", first)
    last, unrelated = add("value", second), add("image", third)

    def move(section, before=None):
        return client.patch(f"/widgets/{moving}/section", json={"section_id": section, "before_id": before})

    assert move(second, first_sibling).status_code == 422
    moved = move(second, last)
    assert moved.status_code == 200, moved.json()
    groups = {widget["id"]: widget["content"]["targets"] for widget in moved.json()["pages"][0]["widgets"]
              if widget["content"]["kind"] == "container"}
    assert groups == {first: [first_sibling], second: [moving, last], third: [unrelated]}
    detached = move(None)
    assert detached.status_code == 200, detached.json()
    groups = {widget["id"]: widget["content"]["targets"] for widget in detached.json()["pages"][0]["widgets"]
              if widget["content"]["kind"] == "container"}
    assert groups.pop(first) == [first_sibling] and groups.pop(second) == [last] and groups.pop(third) == [unrelated]
    assert list(groups.values()) == [[moving]]


def test_add_widget_stays_with_the_selected_page_or_section(client):
    report = client.post("/reports/blank").json()
    first = report["pages"][0]
    section = first["widgets"][0]["id"]
    second = client.post(f"/reports/{report['id']}/pages", json={}).json()

    def add(page, **target):
        return client.post("/widgets", json={
            "page_id": page["id"], "type": "studio", "studio": {"kind": "value"}, **target,
        })

    other = add(first).json()["widget"]
    inserted = add(first, after_widget_id=section)
    assert inserted.status_code == 201, inserted.json()
    member = add(first, section_id=section)
    assert member.status_code == 201, member.json()
    on_second = add(second)
    assert on_second.status_code == 201, on_second.json()
    assert add(second, section_id=section).status_code == 422
    assert add(second, after_widget_id=section).status_code == 422

    pages = client.get(f"/reports/{report['id']}").json()["pages"]
    assert [widget["id"] for widget in pages[0]["widgets"]] == [
        section, inserted.json()["widget"]["id"], other["id"], member.json()["widget"]["id"],
    ]
    assert pages[0]["widgets"][0]["content"]["targets"] == [member.json()["widget"]["id"]]
    assert [widget["id"] for widget in pages[1]["widgets"]] == [on_second.json()["widget"]["id"]]


@pytest.fixture
def comparison(client, example, intake_request, run_jobs, monkeypatch):
    sample = example("claim")
    intake = intake_request["intake"]
    gdp = intake["indicators"][0]
    intake.update(report_type="comparative_analysis", economies=["KEN", "RWA"])

    def observed(about, economies, first, last):
        metadata = {
            "indicator": {"id": about["idno"], "name": about["name"]},
            "unit": {"code": about["measurement_unit"], "name": about["measurement_unit"]},
        }
        rows = []
        for economy in economies:
            for year in range(first, last + 1):
                if economy == "RWA" and year == 2019 and about["idno"] == POPULATION["id"]:
                    continue
                position = 1 if economy == "KEN" else 2
                fingerprint = hashlib.sha256(f"{about['idno']}/{economy}/{year}".encode()).hexdigest()
                rows.append(sample | metadata | {
                    "id": db.new_id("clm"),
                    "economy": {"code": economy, "name": "Kenya" if economy == "KEN" else "Rwanda"},
                    "period": str(year),
                    "value": str((year - 2018) * 100 + position),
                    "fingerprint": "sha256:" + fingerprint,
                    "evidence_url": f"https://data360api.worldbank.org/data360/data?INDICATOR={about['idno']}",
                })
        return rows

    monkeypatch.setattr(data360, "claims", observed)
    made = client.post("/reports", json=intake_request).json()
    client.post(f"/reports/{made['id']}/outline")
    run_jobs()
    report = client.get(f"/reports/{made['id']}").json()
    return report, gdp


def test_palette_views_generate_with_evidence_and_export(client, comparison, run_jobs, monkeypatch):
    report, gdp = comparison
    report_id = report["id"]
    page = report["pages"][0]["id"]

    def add(display, title, **settings):
        response = client.post("/widgets", json={
            "page_id": page, "type": "kpi" if display == "stats" else "chart", "add_to_outline": True,
            "display": display, "title": title, **settings,
        })
        assert response.status_code == 201, response.json()
        assert response.json()["job_id"] is None
        return response.json()["widget"]["id"]

    ids = {
        "line": add("line", "Line through time"),
        "bar": add("bar", "Bar comparison"),
        "area": add("area", "Area over time"),
        "pie": add("pie", "Population share", year=2023, indicator=POPULATION),
        "scatter": add("scatter", "Paired observations", indicator=gdp, additional_indicators=[POPULATION]),
        "map": add("map", "Country map", year=2023),
        "stats": add("stats", "Indicators at a glance", year=2023, economies=["KEN"],
                     indicator=gdp, additional_indicators=[POPULATION]),
    }
    rich = client.post("/widgets", json={"page_id": page, "type": "narrative", "by_hand": True,
                                       "rich_text": True, "add_to_outline": True, "title": "Editor notes"})
    assert rich.status_code == 201
    rich_widget = rich.json()["widget"]
    body = {"format": "richtext", "blocks": [
        {"type": "heading2", "children": [{"text": "What the data shows"}]},
        {"type": "bullets", "children": [{"text": "Compare the economies\nCheck the measurement units"}]},
    ]}
    reply = client.patch(f"/widgets/{rich_widget['id']}/draft", json={"row_version": rich_widget["row_version"],
                                                                    "content": body})
    assert reply.status_code == 200 and reply.json()["content"] == body

    assert client.post(f"/reports/{report_id}/generate").status_code == 202
    run_jobs()
    report = client.get(f"/reports/{report_id}").json()
    widgets = {widget["id"]: widget for page in report["pages"] for widget in page["widgets"]}
    for mode, id in ids.items():
        widget = widgets[id]
        assert widget["state"] == "draft", widget["failure"]
        assert widget["verified"]["n"] == widget["verified"]["m"] > 0
        if mode != "stats":
            assert widget["content"]["chart_type"] == mode
    pair = widgets[ids["scatter"]]["content"]
    assert pair["unmatched"] == 1 and len(pair["points"]) == 9
    assert all(row["x_value"]["verified"] and row["y_value"]["verified"] for row in pair["points"])
    assert [row["economy"] for row in widgets[ids["pie"]]["content"]["items"]] == ["KEN", "RWA"]
    assert len(widgets[ids["stats"]]["content"]["items"]) == 2

    version = client.post(f"/reports/{report_id}/finalise").json()["id"]
    links = client.get(f"/versions/{version}/evidence-links").json()
    assert len(links[ids["scatter"]]) == len(links[ids["stats"]]) == 2
    assert links[ids["pie"]][0]["url"].endswith(POPULATION["id"])
    assert rich_widget["id"] not in links
    monkeypatch.setattr(export, "COMPRESS", 0)
    job = client.post(f"/versions/{version}/exports").json()
    run_jobs()
    pdf = client.get(f"/exports/{job['export_id']}/download")
    assert pdf.status_code == 200 and pdf.content.startswith(b"%PDF")
    for title in (b"Country map", b"Population share", b"Horizontal axis", b"Area over time",
                  b"Indicators at a glance", b"What the data shows", b"Check the measurement units", b"/URI"):
        assert title in pdf.content


def test_pie_rejects_an_indicator_that_cannot_be_summed(client, comparison):
    report, gdp = comparison
    reply = client.post("/widgets", json={"page_id": report["pages"][0]["id"], "type": "chart",
                                         "display": "pie", "year": 2023, "add_to_outline": True, "indicator": gdp})
    assert reply.status_code == 422
    assert "values can be added" in reply.json()["errors"][0]["message"]
