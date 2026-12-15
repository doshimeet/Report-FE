"""Build the live palette's extra views from verified Data360 observations."""
from collections.abc import Iterable
from math import isfinite

from app import builders, claims
from app.errors import Failure


def candidate(about: dict, made: list[dict]) -> dict:
    return {"title": about["name"], "unit": about.get("measurement_unit") or made[0]["unit"]["name"]}


def observation_key(claim: dict) -> tuple[str, str]:
    return claim["economy"]["code"], claim["period"]


def observations(rows: Iterable[dict]) -> dict[tuple[str, str], dict]:
    indexed = {}
    for row in rows:
        key = observation_key(row)
        if key in indexed:
            raise Failure("ambiguous-data", "Choose a series with one observation per economy and period.")
        try:
            usable = isfinite(float(row["value"]))
        except (TypeError, ValueError):
            usable = False
        if not usable:
            raise Failure("ambiguous-data", "The series contains a value that cannot be plotted.")
        indexed[key] = row
    return indexed


def series_item(row: dict) -> dict:
    return {"name": row["economy"]["name"], "economy": row["economy"]["code"],
            "period": row["period"], "number": float(row["value"]), "value": claims.ref(row)}


def check_pie(about: dict, economies: list[str]) -> None:
    if (about.get("aggregation_method") or "").strip().casefold() != "sum":
        raise Failure("invalid-pie", "Choose an indicator whose values can be added, such as total population.")
    aggregates = {area["code"] for area in about.get("geographic_units") or []}
    if aggregates.intersection(economies):
        raise Failure("invalid-pie", "Choose individual economies for a pie. Regional totals can overlap.")


def snapshot(display: str, about: dict, made: list[dict], economies: list[str]) -> dict:
    """A map shows gaps. A pie requires every selected member of a valid total."""
    rows = list(observations(made).values())
    if len({row["period"] for row in rows}) != 1 or len({row["economy"]["code"] for row in rows}) != len(rows):
        raise Failure("ambiguous-data", "Choose a series with one observation per economy in the same period.")
    if display == "pie":
        check_pie(about, economies)
        if set(economies) != {row["economy"]["code"] for row in rows}:
            raise Failure("invalid-pie", "A pie needs data for every selected economy in the same year.")
        units = {(row["unit"]["code"], row["multiplier"]) for row in rows}
        values = [float(row["value"]) for row in rows]
        if len(units) != 1 or min(values) < 0 or not any(values):
            raise Failure("invalid-pie", "A pie needs non-negative values in the same unit and a positive total.")
    missing = [economy for economy in economies if all(row["economy"]["code"] != economy for row in rows)]
    return {"chart_type": display, "allowed_chart_types": [display],
            "y": candidate(about, made), "items": [series_item(row) for row in rows], "missing": missing}


def scatter(about: dict, made: list[dict], other: dict, other_rows: list[dict]) -> dict:
    xs, ys = observations(made), observations(other_rows)
    common = sorted(xs.keys() & ys.keys())
    if len(common) < 2:
        raise Failure("no-matched-points", "Choose indicators with at least two matching economy and period pairs.")
    points = [{"economy": key[0], "period": key[1], "name": xs[key]["economy"]["name"],
               "x": float(xs[key]["value"]), "y": float(ys[key]["value"]),
               "x_value": claims.ref(xs[key]), "y_value": claims.ref(ys[key])} for key in common]
    return {"chart_type": "scatter", "allowed_chart_types": ["scatter"],
            "x": candidate(about, made), "y": candidate(other, other_rows), "points": points,
            "unmatched": len(xs.keys() ^ ys.keys())}


def stats(series: list[tuple[dict, list[dict]]]) -> dict:
    items = []
    for about, made in series:
        rows = list(observations(made).values())
        if len(rows) != 1:
            raise Failure("ambiguous-data", "A stats card needs one observation per indicator for the selected economy.")
        row = rows[0]
        items.append({"label": about["name"], "value": claims.ref(row), "unit": candidate(about, made)["unit"],
                      "period": row["period"]})
    return {"items": items}


def build(display: str, series: list[tuple[dict, list[dict]]], economies: list[str]) -> dict:
    about, made = series[0]
    if display == "stats":
        return stats(series)
    if display in ("pie", "map"):
        return snapshot(display, about, made, economies)
    if display == "scatter":
        return scatter(about, made, *series[1])
    observations(made)
    chart = builders.chart(about | {"measurement_unit": candidate(about, made)["unit"]}, made)
    return {**chart, "chart_type": display, "allowed_chart_types": ["line", "bar", "area"],
            "description": chart["description"].replace("Line chart", f"{display.capitalize()} chart", 1)}
