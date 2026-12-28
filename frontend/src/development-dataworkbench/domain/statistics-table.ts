// The result of a calculation as a table of plain values, to copy into a spreadsheet, R, Stata or a document
// (owner request 2026-12-24). Numbers keep their precision; only the widget rounds them.

import type { Computation } from "@/development-dataworkbench/services";
import { BOX_PLOT_MIN, computedSeries, summarise, type Basis, type CalculationResult, type Pair, type ValueGroup } from "./statistics";

export type Cell = string | number | null;
export interface ResultTable {
  title: string;
  columns: string[];
  rows: Cell[][];
}

export interface TableWords {
  value: string;
  statistic: string;
  count: string;
  mean: string;
  median: string;
  deviation: string;
  variation: string;
  min: string;
  minAt: string;
  lower: string;
  upper: string;
  spread: string;
  max: string;
  maxAt: string;
  trend: string;
  fit: string;
  growth: string;
  firstSeries: string;
  secondSeries: string;
  correlation: string;
  pairs: Record<Basis, string>;
}

const exact = (value: number | null) => (value === null ? null : Number(value.toPrecision(12)));

export function operationTable(title: string, per: string, { rows }: CalculationResult, w: TableWords): ResultTable {
  return { title, columns: [per, w.value], rows: rows.map((row) => [row.label || w.value, exact(row.value)]) };
}

/** The results the API gave: a row for each year with a column for each economy, or a row for each economy. */
export function computedTable(title: string, per: string, computation: Computation, all: string, w: TableWords): ResultTable {
  const series = computedSeries(computation, all);
  const labels = [...new Set(series.flatMap((one) => one.data.map((point) => point.label)))];
  return {
    title,
    columns: [per, ...series.map((one) => one.name || w.value)],
    rows: labels.map((label) => [label, ...series.map((one) => exact(one.data.find((point) => point.label === label)?.value ?? null))]),
  };
}

export function summaryTable(title: string, groups: ValueGroup[], percentages: boolean, w: TableWords, boxOnly = false): ResultTable {
  const kept = boxOnly ? groups.filter((group) => group.values.length >= BOX_PLOT_MIN) : groups;
  const all = kept.map((group) => summarise(group, percentages));
  type One = (typeof all)[number];
  const row = (name: string, cell: (one: One) => Cell): Cell[] => [name, ...all.map(cell)];
  const five = [
    row(w.min, (one) => exact(one.min.value)),
    row(w.lower, (one) => exact(one.lower)),
    row(w.median, (one) => exact(one.median)),
    row(w.upper, (one) => exact(one.upper)),
    row(w.max, (one) => exact(one.max.value)),
  ];
  const rows = boxOnly
    ? [row(w.count, (one) => one.count), ...five]
    : [
        row(w.count, (one) => one.count),
        row(w.mean, (one) => exact(one.mean)),
        row(w.deviation, (one) => exact(one.deviation)),
        row(w.variation, (one) => exact(one.variation)),
        ...five,
        row(w.spread, (one) => exact(one.upper - one.lower)),
        row(w.minAt, (one) => one.min.label),
        row(w.maxAt, (one) => one.max.label),
        row(w.trend, (one) => exact(one.trend)),
        row(w.fit, (one) => exact(one.fit)),
        row(w.growth, (one) => exact(one.growth)),
      ].filter(([, ...cells]) => cells.some((cell) => cell !== null));
  return { title, columns: [w.statistic, ...kept.map((group) => group.name || w.value)], rows };
}

export function correlationTable(title: string, pairs: Pair[], basis: Basis, w: TableWords): ResultTable {
  return {
    title,
    columns: [w.firstSeries, w.secondSeries, w.correlation, w.pairs[basis]],
    rows: pairs.map((pair) => [pair.first, pair.second, exact(pair.r), pair.count]),
  };
}

// A tab or a line break inside a name would start another cell.
const flat = (cell: Cell) => (cell === null ? "" : String(cell).replace(/\s+/g, " "));
const safe = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The table for the clipboard: with tabs for a spreadsheet, and as HTML for a document. `notes` adds its title and what is said of it. */
export function forClipboard({ title, columns, rows }: ResultTable, notes?: string[]): { text: string; html: string } {
  const lines = [columns, ...rows].map((row) => row.map(flat).join("\t"));
  const line = (row: Cell[], tag: "th" | "td") => `<tr>${row.map((cell) => `<${tag}>${safe(flat(cell))}</${tag}>`).join("")}</tr>`;
  const table = `<table border="1"><thead>${line(columns, "th")}</thead><tbody>${rows.map((row) => line(row, "td")).join("")}</tbody></table>`;
  if (!notes) return { text: lines.join("\n"), html: table };
  return {
    text: [title, "", ...lines, "", ...notes].join("\n"),
    html: `<p><strong>${safe(title)}</strong></p>${table}${notes.map((note) => `<p>${safe(note)}</p>`).join("")}`,
  };
}
