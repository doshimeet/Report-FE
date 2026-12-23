// Pure TypeScript: no React, no strings (R-28, R-23).
//
// A chart of many economies (owner request 2026-12-22): with 48 of them the legend fills the widget and no
// bar or line can be told from another. Past the seven colours and shapes there are, a chart shows the
// highest and the lowest few. Every value stays in the chart's data table (R-06).

import type { CategoryDatum, NamedSeries } from "./widget";

/** The most series a chart draws in full: one for each colour and shape. */
export const MAX_SERIES = 7;

export const isCrowded = (series: readonly unknown[] | null | undefined) => (series?.length ?? 0) > MAX_SERIES;

export interface RankedSeries {
  /** The period they are ranked by. */
  label: string;
  /** How many have a value in it. */
  count: number;
  highest: NamedSeries[];
  lowest: NamedSeries[];
}

/** The `each` highest and `each` lowest series, from the highest down, by their value in the period that most
 *  of them have, the latest of those. With no more than twice `each`, all of them are among the highest. */
export function rankSeries(series: readonly NamedSeries[], each: number): RankedSeries | null {
  const counts = new Map<string, number>();
  for (const one of series) for (const { label } of one.data) counts.set(label, (counts.get(label) ?? 0) + 1);
  const most = Math.max(0, ...counts.values());
  const label = [...counts].filter(([, count]) => count === most).map(([one]) => one).sort().at(-1);
  if (label === undefined) return null;
  const valueIn = (one: NamedSeries) => one.data.find((datum) => datum.label === label)?.value;
  const ranked = series
    .flatMap((one) => {
      const value = valueIn(one);
      return value === undefined ? [] : [{ one, value }];
    })
    .sort((a, b) => b.value - a.value)
    .map(({ one }) => one);
  const whole = ranked.length <= 2 * each;
  return {
    label,
    count: ranked.length,
    highest: whole ? ranked : ranked.slice(0, each),
    lowest: whole ? [] : ranked.slice(-each),
  };
}

/** One bar for each ranked series: its name and its value in the period they are ranked by. */
export const barsOf = (series: readonly NamedSeries[], label: string): CategoryDatum[] =>
  series.flatMap((one) => one.data.filter((datum) => datum.label === label).map((datum) => ({ ...datum, label: one.name })));
