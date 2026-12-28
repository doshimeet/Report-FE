// Pure TypeScript: no React, no strings (R-28, R-23).
//
// The values the source holds for a request, and how each kind of element shows them (owner request 2026-12-20).
// The widgets that much data calls for are in widget-suggestions.ts. The values come from the API; nothing here makes one up.

import { isCrowded } from "./ranked-series";
import { MONTHS } from "./request";
import type { WidgetContent } from "./widget";
import type { ElementKind } from "./widget-structure";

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
  /** Too many values to wait for: they are read while the report is built. `most`: more than a report can hold. */
  | { status: "large"; values: number; seconds: number; most: number | null }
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
      return { type: kind, data: [{ label: timeOf(last), value: shown(last.value), unit }], caption: several ? `${name}, ${timeOf(last)}` : undefined };
    }
    case "stats":
      return { type: kind, data: latest.map(({ name, last }) => ({ label: `${name}, ${timeOf(last)}`, value: shown(last.value), unit })) };
    case "line":
    case "bar":
    case "area":
      return { type: kind, data: lines[0].data, series: several ? lines : undefined };
    case "pie":
      // No pie can be read with this many slices: the bars rank them.
      if (isCrowded(lines)) return { type: "bar", data: lines[0].data, series: lines };
      return { type: kind, data: several ? latest.map(({ name, last }) => ({ label: `${name} (${timeOf(last)})`, value: shown(last.value) })) : lines[0].data };
    case "scatter":
      return {
        type: kind,
        data: series.flatMap((one) =>
          one.points.map((point) => ({ label: several ? `${one.name}, ${timeOf(point)}` : timeOf(point), x: along(point), y: shown(point.value) }))
        ),
      };
    case "datatable":
      return { type: kind, data: lines.flatMap((one) => one.data.map((row) => ({ ...row, label: several ? `${one.name}, ${row.label}` : row.label }))) };
    case "map": {
      // One time for every economy, so the shades compare.
      const newest = latest.map(({ last }) => timeKey(last)).sort().at(-1);
      return { type: kind, data: latest.flatMap(({ code, last }) => (timeKey(last) === newest ? [{ label: code, value: shown(last.value) }] : [])) };
    }
  }
}
