import { safeLink } from "@/atlas/domain/studio-widget";
import type {
  ApiReport, ApiWidget, ChartContent, KpiContent, SeriesChartContent, TableContent,
} from "@/atlas/services/types";

export interface SourceLink { label: string; url: string }

export function widgetClaims(widget: ApiWidget, claims: ApiReport["claims"]) {
  const ids = new Set<string>();
  function collect(value: unknown) {
    if (!value || typeof value !== "object") return;
    if ("claim" in value && typeof value.claim === "string") ids.add(value.claim);
    else Object.values(value).forEach(collect);
  }
  collect([widget.content, widget.insight]);
  return [...ids].flatMap((id) => claims[id] ? [claims[id]] : []);
}

export function sourceLinks(widget: ApiWidget, claims: ApiReport["claims"]): SourceLink[] {
  const links = new Map<string, string>();
  for (const claim of widgetClaims(widget, claims)) {
    const url = safeLink(claim.evidence_url ?? undefined);
    if (url) links.set(url, claim.dataset || claim.source || "Data360");
  }
  return [...links].map(([url, label]) => ({ url, label }));
}

export function seriesObservations(content: SeriesChartContent) {
  const periods = [...new Set(content.series.flatMap(({ points }) => points.map(({ x }) => x)))].sort();
  const series = content.series.map(({ name, points }, index) => ({
    key: `s${index}`, name, values: new Map(points.map((point) => [point.x, point])),
  }));
  return { periods, series };
}

export function seriesTable({ periods, series }: ReturnType<typeof seriesObservations>): TableContent {
  return {
    columns: [{ key: "period", label: "Period" }, ...series.map(({ key, name: label }) => ({ key, label }))],
    rows: periods.map((period) => ({
      period, ...Object.fromEntries(series.map(({ key, values }) => [key, values.get(period) ?? "—"])),
    })),
  };
}

export function keyFigureTable(content: KpiContent): TableContent {
  return {
    columns: [{ key: "label", label: "Key figure" }, { key: "value", label: "Value" }, { key: "unit", label: "Unit" }],
    rows: content.items.map(({ label, value, unit }) => ({ label, value, unit })),
  };
}

export function widgetTable(widget: ApiWidget): TableContent | undefined {
  if (!widget.content) return;
  if (widget.type === "table") return widget.content as TableContent;
  if (widget.type === "kpi") return keyFigureTable(widget.content as KpiContent);
  if (widget.type !== "chart") return;
  const chart = widget.content as ChartContent;
  if ("series" in chart) return seriesTable(seriesObservations(chart));
  const scope = [{ key: "economy", label: "Economy" }, { key: "period", label: "Period" }];
  if (chart.chart_type === "scatter") return {
    columns: [...scope, { key: "x", label: chart.x.title }, { key: "y", label: chart.y.title }],
    rows: chart.points.map(({ name: economy, period, x_value: x, y_value: y }) => ({ economy, period, x, y })),
  };
  return {
    columns: [...scope, { key: "value", label: chart.y.title }],
    rows: chart.items.map(({ name: economy, period, value }) => ({ economy, period, value })),
  };
}

export function missingData(widget: ApiWidget): string | undefined {
  const content = widget.content;
  if (!content) return;
  if ("missing" in content && content.missing.length) return `Missing values for ${content.missing.join(", ")}.`;
  if ("unmatched" in content && content.unmatched) return `${content.unmatched} observations have no matching value.`;
  if ("partial_data" in content && content.partial_data === true) {
    return "Data is missing for part of the selected geography or period.";
  }
}
