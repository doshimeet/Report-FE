// The designed widgets, filled with the API's data. The API has six widget types; a chart carries five
// styles and a key figure one value per economy, so they hold the data of eleven designs. Which designs the
// editor offers is in live/designs.ts.

import type { CategoryDatum, NamedSeries, WidgetContent, WidgetModel } from "@/development-dataworkbench/domain/widget";
import type { ApiWidget, ChartContent, KpiContent, Mark, TableContent } from "@/development-dataworkbench/services";

/** Key figures: the first value alone (Key figure), or one per economy (Key figures). */
export type FigureView = "one" | "all";

const markOf = ({ claim, display, verified }: Mark): Mark => ({ claim, display, verified });
const numberOf = (display: string) => Number(display.replace(/,/g, "")) || 0;

function seriesOf(content: ChartContent): NamedSeries[] {
  return content.series.map((one) => ({
    name: one.name,
    data: one.points.map((point) => ({ label: point.x, value: point.y, mark: markOf(point) })),
  }));
}

/** The slices of a pie: the years of one economy, or with several economies the last year each has. */
function slicesOf(content: ChartContent): CategoryDatum[] {
  if (content.series.length === 1) {
    return content.series[0].points.map((point) => ({ label: point.x, value: point.y, mark: markOf(point) }));
  }
  return content.series.flatMap((one) => {
    const last = one.points[one.points.length - 1];
    return last ? [{ label: `${one.name} (${last.x})`, value: last.y, mark: markOf(last) }] : [];
  });
}

function chartContent(content: ChartContent): WidgetContent {
  const series = seriesOf(content);
  const data = series[0]?.data ?? [];
  switch (content.chart_type) {
    case "pie":
      return { kind: "pie", data: slicesOf(content) };
    case "scatter":
      return {
        kind: "scatter",
        data: content.series.flatMap((one) =>
          one.points.map((point) => ({
            label: content.series.length > 1 ? `${one.name}, ${point.x}` : point.x,
            x: Number(point.x),
            y: point.y,
            mark: markOf(point),
          }))
        ),
      };
    case "bar":
    case "area":
    case "line":
      return { kind: content.chart_type, data, series: series.length > 1 ? series : undefined };
  }
}

function figuresContent(content: KpiContent, view: FigureView): WidgetContent {
  const rows = content.items.map((item) => ({
    label: view === "one" ? item.period : item.label,
    value: numberOf(item.value.display),
    unit: item.unit,
    mark: markOf(item.value),
  }));
  // One figure of several economies names its own, or it would read as the figure of them all.
  const caption = content.items.length > 1 ? content.items[0].label : undefined;
  return view === "one" ? { kind: "stat", data: rows.slice(0, 1), caption } : { kind: "stats", data: rows };
}

function tableContent(content: TableContent): WidgetContent {
  const economies = new Set(content.rows.map((row) => row.economy));
  return {
    kind: "datatable",
    data: content.rows.flatMap((row) => {
      const value = row.value;
      if (typeof value !== "object") return [];
      const period = String(row.period ?? "");
      return [
        {
          label: economies.size > 1 ? `${String(row.economy)}, ${period}` : period,
          value: numberOf(value.display),
          mark: markOf(value),
        },
      ];
    }),
  };
}

/** The figure view of a key figure widget: the one chosen, else one value when there is only one. */
export function figureViewOf(api: ApiWidget, views: Record<string, FigureView>): FigureView {
  // A widget built from elements has its choice in the API.
  const held = api.type === "kpi" ? (api.content as KpiContent | null)?.figures : undefined;
  const chosen = held ?? views[api.id];
  if (chosen) return chosen;
  if (api.type !== "kpi") return "all";
  return (api.content as KpiContent | null)?.items?.length === 1 ? "one" : "all";
}

/**
 * The widget as its design draws it: the same widget with the design's content, made from the API's.
 * Null for a widget with no data yet, and for text, map and picture, which are drawn as they are.
 */
export function designedWidget(widget: WidgetModel, api: ApiWidget, figures: FigureView): WidgetModel | null {
  if (!api.content) return null;
  const content =
    api.type === "chart"
      ? chartContent(api.content as ChartContent)
      : api.type === "kpi"
        ? figuresContent(api.content as KpiContent, figures)
        : api.type === "table"
          ? tableContent(api.content as TableContent)
          : null;
  return content ? { ...widget, content } : null;
}
