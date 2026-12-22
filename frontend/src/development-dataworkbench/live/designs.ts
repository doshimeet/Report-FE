// The designed widgets, filled with the API's data. The API has six widget types; a chart carries five
// styles and a key figure one value per economy, so they hold the data of eleven designs. A widget
// keeps its API type on the canvas (the edits, the checks and the evidence read it), and is drawn
// with the design its data asks for. Rich text has no design here yet: the API's text keeps only
// paragraphs and headings.

import { create } from "zustand";
import { persist } from "zustand/middleware";

import type { WidgetKind } from "@/development-dataworkbench/domain/widget";
import { ELEMENT_KINDS, type ElementKind } from "@/development-dataworkbench/domain/widget-structure";
import type { ApiElement, ChartType } from "@/development-dataworkbench/services";
import type { FigureView } from "@/product-viewer/designs";

/** The designs the Add widget menu offers with the API on, in its order: the elements of a widget. */
export const LIVE_DESIGNS = ELEMENT_KINDS satisfies readonly WidgetKind[];
export type LiveDesign = ElementKind;

export function isLiveDesign(kind: string): kind is LiveDesign {
  return (LIVE_DESIGNS as readonly string[]).includes(kind);
}

export { designedWidget, figureViewOf } from "@/product-viewer/designs";
export type { FigureView };

type ElementLiveKind = "narrative" | "kpi" | "chart" | "table" | "live-map" | "live-image";

/** What the API makes for each design: its widget type, and the chart style or figure view it is drawn in. */
export const DESIGN_SOURCE: Record<LiveDesign, { kind: ElementLiveKind; chart?: ChartType; figures?: FigureView }> = {
  text: { kind: "narrative" },
  stat: { kind: "kpi", figures: "one" },
  stats: { kind: "kpi", figures: "all" },
  bar: { kind: "chart", chart: "bar" },
  line: { kind: "chart", chart: "line" },
  area: { kind: "chart", chart: "area" },
  scatter: { kind: "chart", chart: "scatter" },
  pie: { kind: "chart", chart: "pie" },
  datatable: { kind: "table" },
  map: { kind: "live-map" },
  image: { kind: "live-image" },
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
  const { kind: live, chart, figures } = DESIGN_SOURCE[kind];
  return { type: TYPE_OF[live], ...(chart ? { chart_type: chart } : {}), ...(figures ? { figures } : {}) };
}

/** The element an API element came from. */
export function elementKindOf({ type, chart_type, figures }: ApiElement): ElementKind {
  return (
    LIVE_DESIGNS.find((kind) => {
      const source = DESIGN_SOURCE[kind];
      return (
        TYPE_OF[source.kind] === type &&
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
