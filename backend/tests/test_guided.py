"""The editor confirms a Data360 scope before the guided planner runs."""
import pytest

from app import data360, db, guided, plan, usage
from app.schemas import StudioContent


def test_discovery_suggests_series_and_leaves_selection_to_the_editor(client, monkeypatch):
    calls = []
    monkeypatch.setattr(data360, "economies", lambda _name: [
        {"name": "Kenya", "code": "KEN", "score": 100, "is_group": False},
    ])

    def search(tool, arguments):
        calls.append((tool, arguments))
        return {"indicators": [{
            "idno": "EXACT_ID", "database_id": "SOURCE", "database_name": "Example dataset", "name": "Example",
        }]}

    monkeypatch.setattr(data360, "call", search)
    response = client.post("/guided/discover", json={
        "question": "How did GDP per capita change in Kenya from 2019 to 2023?", "economy_hints": ["Kenya"],
    })
    assert response.status_code == 200
    result = response.json()
    assert result["years"] == [2019, 2023]
    assert result["economies"] == [{"code": "KEN", "name": "Kenya"}]
    assert result["indicators"][0]["id"] == "EXACT_ID"
    assert calls == [("data360_search_indicators", {"query": "gdp per capita", "limit": 10, "required_country": "KEN"})]


def test_coverage_uses_observed_years_and_blocks_comparison_without_overlap(client, intake_request, monkeypatch):
    intake = intake_request["intake"]
    intake["economies"] = ["KEN", "RWA"]
    intake["report_type"] = "comparative_analysis"
    monkeypatch.setattr(data360, "rows", lambda *args, **kwargs: [
        {"REF_AREA": "KEN", "TIME_PERIOD": "2020", "OBS_VALUE": "1"},
        {"REF_AREA": "RWA", "TIME_PERIOD": "2021", "OBS_VALUE": "2"},
    ])
    scope = {field: intake[field] for field in ("economies", "indicators", "period")}
    result = client.post("/guided/coverage", json=scope).json()
    assert result[0]["years"] == {"KEN": [2020], "RWA": [2021]}
    refused = client.post("/guided/reports", json=intake_request)
    assert refused.status_code == 422
    assert "no year in common" in refused.json()["errors"][0]["message"]
    assert client.get("/reports").json() == []


def test_confirmed_ids_reach_the_model_outline_and_retry_keeps_one_report(client, intake_request, run_jobs, answers):
    intake_request["intake"]["output_layout"] = "canvas"
    answers({"pages": [{"title": "Income trends in Kenya", "columns": 2, "widgets": [
        {"type": "chart", "title": "Track income per person", "width": "full", "series": 0},
        {"type": "narrative", "title": "Explain changes in the trend", "width": "full", "series": None},
    ]}]})
    headers = {"Idempotency-Key": "confirmed-scope"}
    first = client.post("/guided/reports", json=intake_request, headers=headers)
    assert first.status_code == 202
    assert client.post("/guided/reports", json=intake_request, headers=headers).json() == first.json()
    run_jobs()
    report = client.get(f"/reports/{first.json()['report_id']}").json()
    assert report["status"] == "outline"
    assert report["pages"][0]["title"] == "Income trends in Kenya"
    chart = report["pages"][0]["widgets"][0]
    assert chart["plan"]["indicator"]["id"] == intake_request["intake"]["indicators"][0]["id"]
    assert intake_request["intake"]["request"] in answers.asked[0]
    assert len(client.get("/reports").json()) == 1
    with db.open_session() as session:
        assert usage.spent(session)["calls"] == 1


def test_a_model_cannot_add_an_unconfirmed_series(client, intake_request, run_jobs, answers):
    intake_request["intake"]["output_layout"] = "canvas"
    intake_request["intake"]["request"] = "List the values by year for Kenya."
    answers({"pages": [{"title": "Unconfirmed data", "columns": 2, "widgets": [
        {"type": "chart", "title": "A different series", "width": "full", "series": 5},
    ]}]})
    reply = client.post("/guided/reports", json=intake_request)
    assert reply.status_code == 202
    run_jobs()
    report = client.get(f"/reports/{reply.json()['report_id']}").json()
    assert report["status"] == "outline"
    assert report["pages"][0]["title"] == "Overview"
    assert report["pages"][0]["widgets"][0]["type"] == "table"
    assert report["intake"]["indicators"][0]["id"] == intake_request["intake"]["indicators"][0]["id"]


def test_guided_outline_groups_chart_and_text_without_repeating_the_chart(client, intake_request, run_jobs, answers):
    intake_request["intake"]["output_layout"] = "canvas"
    answers({"pages": [{"title": "Comparison", "columns": 2, "widgets": [
        {"type": "chart", "title": "Trend", "width": "full", "series": 0},
        {"type": "narrative", "title": "What changed", "width": "full", "series": None},
        {"type": "kpi", "title": "Key figures", "width": "half", "series": 0},
        {"type": "table", "title": "Annual values", "width": "half", "series": 0},
    ]}, {"title": "Same indicator", "columns": 1, "widgets": [
        {"type": "chart", "title": "Trend repeated under another title", "width": "full", "series": 0},
    ]}]})
    reply = client.post("/guided/reports", json=intake_request)
    assert reply.status_code == 202
    run_jobs()
    report = client.get(f"/reports/{reply.json()['report_id']}").json()
    assert len(report["pages"]) == 1
    chart, narrative, figures, table, *sections = report["pages"][0]["widgets"]
    assert [section["content"]["targets"] for section in sections] == [
        [chart["id"], narrative["id"]], [figures["id"], table["id"]],
    ]
    group = report["pages"][0]["sections"][0]["groups"][0]
    assert group["layout"] == "stack" and [item["id"] for item in group["widgets"]] == [chart["id"], narrative["id"]]


def test_split_keeps_widget_ids_and_leaves_edited_sections_intact():
    members = [plan.widget(kind, kind, width, None) for kind, width in (
        ("chart", "full"), ("narrative", "full"), ("kpi", "half"), ("table", "half"),
    )]
    ids = [widget.id for widget in members]
    original = plan.widget("studio", "Comparison", "full", None)
    original.state = "draft"
    original.content = StudioContent(kind="container", layout="grid", columns=2, targets=ids).model_dump()
    page = db.Page(title="Comparison", columns=2, widgets=[*members, original])
    report = db.Report(status="draft", pages=[page])
    original.row_version = 2
    assert guided.split_legacy_sections(report) == 0
    original.row_version = 1
    assert guided.split_legacy_sections(report) == 3
    assert page.widgets[4] is original
    assert [w.content["targets"] for w in page.widgets[4:]] == [ids[:1], ids[1:2], ids[2:]]
    assert [w.id for w in page.widgets[:4]] == ids
    assert guided.split_legacy_sections(report) == 0


@pytest.mark.parametrize("mode", ["freeform", "guided"])
def test_documents_use_separate_widgets_for_the_title_summary_and_evidence(client, intake_request, run_jobs, mode):
    intake_request["intake"].update(mode=mode, output_layout="document")
    accepted = client.post("/guided/reports", json=intake_request)
    assert accepted.status_code == 202
    url = f"/reports/{accepted.json()['report_id']}"
    run_jobs()
    outline = client.get(url).json()
    assert outline["status"] == "outline"
    opening, evidence = outline["pages"]
    assert [section["title"] for section in opening["sections"]] == ["Report title", "Executive summary", "Key indicators"]
    assert [section["title"] for section in evidence["sections"]] == ["Section heading", "Figure 1", "Table 1"]
    assert opening["frame"]["height"] == evidence["frame"]["height"] == 1123
    by_id = {item["id"]: item for page in [opening, evidence] for item in page["widgets"]}
    frame = evidence["sections"][1]["groups"][0]
    title, chart = [by_id[item["id"]] for item in frame["widgets"]]
    assert title["type"] == "narrative" and title["state"] == "draft" and chart["type"] == "chart"
    assert sum(item["type"] == "chart" for item in by_id.values()) == 1
    assert client.post(f"{url}/generate").status_code == 202
    run_jobs()
    draft = client.get(url).json()
    assert draft["status"] == "draft"
    assert draft["verified"]["n"] == draft["verified"]["m"]
    for before, after in zip(outline["pages"], draft["pages"]):
        assert before["id"] == after["id"] and before["sections"] == after["sections"]


def test_a_shape_and_its_border_are_saved_in_the_document(client):
    report = client.post("/reports/blank?empty_canvas=true").json()
    page = report["pages"][0]
    body = {"title": report["title"], "row_version": report["row_version"],
            "pages": [{"id": page["id"], "title": page["title"], "sections": [{
                "id": "wid_section", "title": "Page art", "groups": [{
                    "id": "grp_shape", "title": "Accent", "layout": "free", "widgets": [{
                        "id": "wid_triangle", "appearance": {
                            "padding": 0, "border": "#004370", "border_width": 3, "border_style": "dashed",
                            "border_radius": 5,
                        },
                    }],
                }],
            }]}],
            "edits": [{"id": "wid_triangle", "type": "studio", "title": "Triangle",
                       "studio": {"kind": "shape", "variant": "triangle", "background": "#eaf4fa", "stroke": 3}}]}
    url = f"/reports/{report['id']}"
    saved = client.put(f"{url}/document", json=body)
    assert saved.status_code == 200
    actual = client.get(url).json()["pages"][0]
    shape = next(widget for widget in actual["widgets"] if widget["id"] == "wid_triangle")
    assert shape["content"]["variant"] == "triangle" and shape["state"] == "draft"
    look = actual["sections"][0]["groups"][0]["widgets"][0]["appearance"]
    assert (look["border_width"], look["border_style"], look["border_radius"]) == (3, "dashed", 5)
