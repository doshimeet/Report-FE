// Pure TypeScript: no React, no strings (R-28, R-23).
//
// The values the source holds for a request, how each kind of element shows them, and the widgets that much
// data calls for (owner request 2026-12-20). The values come from the API; nothing here makes one up.

import { isCrowded } from "./ranked-series";
import { MONTHS, parseToneLength } from "./request";
import type { WidgetContent } from "./widget";
import { MAX_STRUCTURES, suggestedWidget, type ElementKind, type WidgetStructure } from "./widget-structure";

/** What the source holds for one indicator of the request, in its economies and period. */
export interface IndicatorShape {
  /** The indicator, by the name it has in the request. */
  indicator: string;
  /** Values in all. 0 when there are none. */
  values: number;
  /** Economies with at least one value. */
  economies: number;
  /** Different years, quarters or months with at least one value. */
  years: number;
  from: number | null;
  to: number | null;
}

/** One value. `period` is given where the source has more than one value a year: "2023-Q4" or "2023-12". */
export interface ValuePoint {
  year: number;
  value: number;
  period?: string;
}

/** A point's time in words: "2023", "Q4 2023" or "Dec 2023". */
export function timeOf({ year, period }: ValuePoint): string {
  const [, part] = period?.split("-") ?? [];
  if (!part) return String(year);
  return part.startsWith("Q") ? `${part} ${year}` : `${MONTHS[Number(part) - 1]?.slice(0, 3) ?? part} ${year}`;
}

const timeKey = ({ year, period }: ValuePoint) => period ?? String(year);

/** Where a point lies along the years: a month is a part of its year. */
function along({ year, period }: ValuePoint): number {
  const [, part] = period?.split("-") ?? [];
  if (!part) return year;
  return year + (part.startsWith("Q") ? (Number(part.slice(1)) - 1) / 4 : (Number(part) - 1) / 12);
}

/** The values of one indicator, one series for each economy that has any, its years in order. */
export interface IndicatorValues {
  unit: string;
  series: { code: string; name: string; points: ValuePoint[] }[];
}

/** One indicator of the request while its values are fetched. Each arrives on its own (owner request 2026-12-20). */
export type IndicatorData = { indicator: string } & (
  /** finding: the economies and the indicator are looked up. fetching: its values are on their way. */
  | { status: "loading"; phase?: "finding" | "fetching" }
  | { status: "ready"; shape: IndicatorShape; values: IndicatorValues }
  | { status: "failed"; reason: string }
  /** The person did not wait for it. */
  | { status: "skipped" }
);

/** What the source holds, counted from the values. */
export function shapeOf(indicator: string, { series }: IndicatorValues): IndicatorShape {
  const years = series.flatMap((one) => one.points.map((point) => point.year));
  return {
    indicator,
    values: years.length,
    economies: series.length,
    years: new Set(series.flatMap((one) => one.points.map(timeKey))).size,
    from: years.length > 0 ? Math.min(...years) : null,
    to: years.length > 0 ? Math.max(...years) : null,
  };
}

/** The ways to show data, by the kind of data they show (owner request 2026-12-20): words and single
 *  numbers, values over the years, and places. A picture is no data, so it is in none of them. */
export const DATA_GROUPS = {
  words: ["text", "stat", "stats"],
  series: ["line", "bar", "area", "scatter", "pie", "datatable"],
  places: ["map"],
} as const satisfies Record<string, readonly ElementKind[]>;
export type DataGroup = keyof typeof DATA_GROUPS;
export const DATA_GROUP_IDS = Object.keys(DATA_GROUPS) as DataGroup[];

/** Why the values cannot be shown this way, or null when they can. */
export function kindProblem(kind: ElementKind, { series }: IndicatorValues): "years" | "negative" | null {
  if (["line", "area", "scatter"].includes(kind) && !series.some((one) => one.points.length > 1)) return "years";
  // A share of a whole cannot be below zero.
  if (kind === "pie" && series.some((one) => one.points.some((point) => point.value < 0))) return "negative";
  return null;
}

/** As the API shows a value: two decimals. */
const shown = (value: number) => Math.round(value * 100) / 100;

/** The values as an element shows them, the way the report draws them. Null for a text and a picture, which
 *  hold none, and where there are no values. */
export function contentOf(kind: ElementKind, { series, unit }: IndicatorValues): WidgetContent | null {
  if (series.length === 0) return null;
  const several = series.length > 1;
  const lines = series.map((one) => ({ name: one.name, data: one.points.map((point) => ({ label: timeOf(point), value: shown(point.value) })) }));
  const latest = series.map((one) => ({ ...one, last: one.points[one.points.length - 1] }));
  switch (kind) {
    case "text":
    case "image":
      return null;
    case "stat": {
      const { name, last } = latest[0];
      return { kind, data: [{ label: timeOf(last), value: shown(last.value), unit }], caption: several ? `${name}, ${timeOf(last)}` : undefined };
    }
    case "stats":
      return { kind, data: latest.map(({ name, last }) => ({ label: `${name}, ${timeOf(last)}`, value: shown(last.value), unit })) };
    case "line":
    case "bar":
    case "area":
      return { kind, data: lines[0].data, series: several ? lines : undefined };
    case "pie":
      // No pie can be read with this many slices: the bars rank them.
      if (isCrowded(lines)) return { kind: "bar", data: lines[0].data, series: lines };
      return { kind, data: several ? latest.map(({ name, last }) => ({ label: `${name} (${timeOf(last)})`, value: shown(last.value) })) : lines[0].data };
    case "scatter":
      return {
        kind,
        data: series.flatMap((one) =>
          one.points.map((point) => ({ label: several ? `${one.name}, ${timeOf(point)}` : timeOf(point), x: along(point), y: shown(point.value) }))
        ),
      };
    case "datatable":
      return { kind, data: lines.flatMap((one) => one.data.map((row) => ({ ...row, label: several ? `${one.name}, ${row.label}` : row.label }))) };
    case "map": {
      // One time for every economy, so the shades compare.
      const newest = latest.map(({ last }) => timeKey(last)).sort().at(-1);
      return { kind, data: latest.flatMap(({ code, last }) => (timeKey(last) === newest ? [{ label: code, value: shown(last.value) }] : [])) };
    }
  }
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
 * The widgets the data calls for, by indicator in the order of the request: one for each that has values,
 * and for the first of them a closer look where there is enough data. A short report keeps to the first
 * kind. No data, no widget. An indicator still on its way has none yet, and one whose values are not
 * known is judged by what was `asked` for.
 */
export function suggestFromData(data: readonly IndicatorData[], toneLength: string, asked: { economies: number; years: number }): WidgetStructure[] {
  const closer = parseToneLength(toneLength).length !== "Short";
  // Which one is first is known only once those before it have answered.
  let first: "open" | "taken" = "open";
  return data
    .flatMap((one): WidgetStructure[] => {
      if (one.status === "loading") {
        first = "taken";
        return [];
      }
      const shape = one.status === "ready" ? one.shape : { indicator: one.indicator, values: asked.economies * asked.years, from: null, to: null, ...asked };
      if (shape.values === 0) return [];
      const more = first === "open" && closer ? moreElements(shape) : [];
      first = "taken";
      return [mainElements(shape), ...more].map((elements) => suggestedWidget(one.indicator, elements));
    })
    .slice(0, MAX_STRUCTURES);
}
