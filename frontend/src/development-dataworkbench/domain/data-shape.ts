// Pure TypeScript: no React, no strings (R-28, R-23).
//
// How much data the source holds for a request, and the widgets that much data calls for (owner request
// 2026-12-20). The sizes come from the API; nothing here guesses one.

import { parseToneLength } from "./request";
import { MAX_STRUCTURES, type ElementKind, type WidgetStructure } from "./widget-structure";

/** What the source holds for one indicator of the request, in its economies and period. */
export interface IndicatorShape {
  /** The indicator, by the name it has in the request. */
  indicator: string;
  /** Values in all. 0 when there are none. */
  values: number;
  /** Economies with at least one value. */
  economies: number;
  /** Different years with at least one value. */
  years: number;
  from: number | null;
  to: number | null;
}

/** The answer of the data check. */
export interface DataCheck {
  shapes: IndicatorShape[];
  /** The widgets the API suggests. Null: they are worked out from the sizes here. */
  widgets: WidgetStructure[] | null;
}

// PROPOSED (R-35): how much data each element needs before it says something the others do not.
/** Fewer years than this are a figure or bars, not a trend. */
const TREND_YEARS = 3;
/** With more years than this, a table gives the values a chart cannot be read for. */
const TABLE_YEARS = 8;
/** More lines than this cannot be told apart. */
const MOST_LINES = 8;
/** Fewer economies than this say nothing on a map. */
const MAP_ECONOMIES = 4;

/** The one widget an indicator needs. */
function mainElements({ economies, years }: IndicatorShape): ElementKind[] {
  const trend = years >= TREND_YEARS;
  if (economies === 1) return trend ? ["stat", "line", "text"] : ["stat", "text"];
  return [trend && economies <= MOST_LINES ? "line" : "bar", "text"];
}

/** What else the data of an indicator is enough for. */
function moreElements({ economies, years }: IndicatorShape): ElementKind[][] {
  if (economies === 1) return years >= TABLE_YEARS ? [["datatable"]] : [];
  return [
    ...(years >= TREND_YEARS ? [["bar", "datatable"] as ElementKind[]] : []),
    ...(economies >= MAP_ECONOMIES ? [["map", "stats"] as ElementKind[]] : []),
  ];
}

/**
 * The widgets the data calls for: one for each indicator that has values, and for the first of them
 * a closer look where there is enough data. A short report keeps to the first kind. No data, no widget.
 */
export function suggestFromData(shapes: readonly IndicatorShape[], toneLength: string): WidgetStructure[] {
  const held = shapes.filter((shape) => shape.values > 0);
  const more = held.length > 0 && parseToneLength(toneLength).length !== "Short" ? moreElements(held[0]) : [];
  return [
    ...held.map((shape) => ({ indicator: shape.indicator, elements: mainElements(shape) })),
    ...more.map((elements) => ({ indicator: held[0].indicator, elements })),
  ]
    .slice(0, MAX_STRUCTURES)
    .map((widget, at) => ({ id: `data-${at + 1}`, title: "", ...widget }));
}

/** The first indicator that has values, for a widget the person adds. */
export const indicatorWithData = (shapes: readonly IndicatorShape[]) => shapes.find((shape) => shape.values > 0)?.indicator ?? null;
