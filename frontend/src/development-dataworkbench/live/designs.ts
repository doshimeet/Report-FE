// The designed widgets, filled with the API's data. The API has six widget types; a chart carries five
// styles and a key figure one value per economy, so they hold the data of eleven designs. A widget
// keeps its API type on the canvas (the edits, the checks and the evidence read it), and is drawn
// with the design its data asks for. Rich text has no design here yet: the API's text keeps only
// paragraphs and headings.

import { create } from "zustand";
import { persist } from "zustand/middleware";

import { seriesName } from "@/development-dataworkbench/domain/element-look";
import { isCrowded } from "@/development-dataworkbench/domain/ranked-series";
import type { CategoryDatum, NamedSeries, WidgetContent, WidgetKind, WidgetModel } from "@/development-dataworkbench/domain/widget";
import { ELEMENT_KINDS, type ElementKind } from "@/development-dataworkbench/domain/widget-structure";
import type { ApiElement, ApiWidget, ChartContent, ChartType, KpiContent, Mark, TableContent } from "@/development-dataworkbench/services";

/** The designs the Add widget menu offers with the API on, in its order: the elements of a widget. */
export const LIVE_DESIGNS = ELEMENT_KINDS satisfies readonly WidgetKind[];
export type LiveDesign = ElementKind;

export function isLiveDesign(kind: string): kind is LiveDesign {
  return (LIVE_DESIGNS as readonly string[]).includes(kind);
}

/** Key figures: the first value alone (Key figure), or one per economy (Key figures). */
export type FigureView = "one" | "all";

type ElementLiveKind = "narrative" | "kpi" | "chart" | "table" | "live-map" | "live-image";

/** What the API makes for each design: its widget type, and the chart style or figure view it is drawn in. */
export const DESIGN_SOURCE: Record<LiveDesign, { type: ElementLiveKind; chart?: ChartType; figures?: FigureView }> = {
  text: { type: "narrative" },
  stat: { type: "kpi", figures: "one" },
  stats: { type: "kpi", figures: "all" },
  bar: { type: "chart", chart: "bar" },
  line: { type: "chart", chart: "line" },
  area: { type: "chart", chart: "area" },
  scatter: { type: "chart", chart: "scatter" },
  pie: { type: "chart", chart: "pie" },
  datatable: { type: "table" },
  map: { type: "live-map" },
  image: { type: "live-image" },
};

const TYPE_OF = {
  narrative: "narrative",
  kpi: "kpi",
  chart: "chart",
  table: "table",
  "live-map": "map",
  "live-image": "image",
} as const satisfies Record<ElementLiveKind, ApiElement["type"]>;

/** An element as the API takes it. */
export function apiElement(kind: ElementKind): ApiElement {
  const { type: live, chart, figures } = DESIGN_SOURCE[kind];
  return { type: TYPE_OF[live], ...(chart ? { chart_type: chart } : {}), ...(figures ? { figures } : {}) };
}

/** The element an API element came from. */
export function elementKindOf({ type, chart_type, figures }: ApiElement): ElementKind {
  return (
    LIVE_DESIGNS.find((kind) => {
      const source = DESIGN_SOURCE[kind];
      return (
        TYPE_OF[source.type] === type &&
        (type !== "chart" || source.chart === (chart_type ?? "line")) &&
        (type !== "kpi" || source.figures === (figures ?? "all"))
      );
    }) ?? "text"
  );
}

// The figure view chosen for each key figure widget. The API keeps no such field, so the choice is
// kept in this browser.
interface FigureViews {
  views: Record<string, FigureView>;
  setView: (widgetId: string, view: FigureView) => void;
}
export const useFigureViews = create<FigureViews>()(
  persist(
    (set) => ({
      views: {},
      setView: (widgetId, view) => set((state) => ({ views: { ...state.views, [widgetId]: view } })),
    }),
    { name: "atlas-figure-views" }
  )
);

const markOf = ({ claim, display, verified }: Mark): Mark => ({ claim, display, verified });
const numberOf = (display: string) => Number(display.replace(/,/g, "")) || 0;

function seriesOf(content: ChartContent): NamedSeries[] {
  return content.series.map((one) => ({
    name: seriesName(content.look, one.name),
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
    return last ? [{ label: `${seriesName(content.look, one.name)} (${last.x})`, value: last.y, mark: markOf(last) }] : [];
  });
}

function chartContent(content: ChartContent): WidgetContent {
  const series = seriesOf(content);
  const data = series[0]?.data ?? [];
  switch (content.chart_type) {
    case "pie":
      // No pie can be read with this many slices: the bars rank them.
      if (isCrowded(series)) return { type: "bar", data, series };
      return { type: "pie", data: slicesOf(content) };
    case "scatter":
      return {
        type: "scatter",
        data: content.series.flatMap((one) =>
          one.points.map((point) => ({
            label: content.series.length > 1 ? `${seriesName(content.look, one.name)}, ${point.x}` : point.x,
            x: Number(point.x),
            y: point.y,
            mark: markOf(point),
          }))
        ),
      };
    case "bar":
    case "area":
    case "line":
      return { type: content.chart_type, data, series: series.length > 1 ? series : undefined };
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
  const caption = content.look?.caption || (content.items.length > 1 ? content.items[0].label : undefined);
  return view === "one" ? { type: "stat", data: rows.slice(0, 1), caption } : { type: "stats", data: rows };
}

function tableContent(content: TableContent): WidgetContent {
  const economies = new Set(content.rows.map((row) => row.economy));
  return {
    type: "datatable",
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
export function designedWidget(widget: WidgetModel, api: Pick<ApiWidget, "type" | "content">, figures: FigureView): WidgetModel | null {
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
