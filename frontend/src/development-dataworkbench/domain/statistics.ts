// Descriptive statistics of the values a chart or table widget already holds. They are calculated in
// the browser and have no claim behind them, so they are never shown as verified.

import type { ChartContent, TableContent } from "@/development-dataworkbench/services";
import type { WidgetContent } from "./widget";

/** The values of one series, such as one economy, in the order the widget shows them. */
export interface ValueGroup {
  name: string;
  values: { label: string; value: number }[];
}

export interface Summary {
  count: number;
  mean: number;
  median: number;
  /** With n - 1. Null for a single value. */
  deviation: number | null;
  min: { label: string; value: number };
  max: { label: string; value: number };
  /** Least-squares change per year. Null unless every label is a different year and there are 3 or more. */
  trend: number | null;
}

/** With fewer values a box plot says more than its data does. */
export const BOX_PLOT_MIN = 5;

const finite = (groups: ValueGroup[]): ValueGroup[] =>
  groups
    .map((group) => ({ ...group, values: group.values.filter((one) => Number.isFinite(one.value)) }))
    .filter((group) => group.values.length > 0);

const parsed = (display: string) => (display.trim() ? Number(display.replace(/,/g, "")) : NaN);

/** The values to calculate from, one group per series. Empty for a widget with none to calculate. */
export function valueGroups(content: WidgetContent): ValueGroup[] {
  switch (content.kind) {
    case "bar":
    case "line":
    case "area":
      return finite(
        content.series?.length
          ? content.series.map((one) => ({ name: one.name, values: one.data }))
          : [{ name: "", values: content.data }]
      );
    case "datatable":
      return finite([{ name: "", values: content.data }]);
    case "scatter":
      return finite([{ name: "", values: content.data.map(({ label, y }) => ({ label, value: y })) }]);
    case "chart": {
      const chart = content.api.content as ChartContent | null;
      return finite(
        (chart?.series ?? []).map((one) => ({
          name: one.name,
          values: one.points.map((point) => ({ label: point.x, value: point.y })),
        }))
      );
    }
    case "table": {
      const table = content.api.content as TableContent | null;
      const groups = new Map<string, ValueGroup>();
      for (const row of table?.rows ?? []) {
        if (typeof row.value !== "object") continue;
        const name = String(row.economy ?? "");
        const group = groups.get(name) ?? { name, values: [] };
        group.values.push({ label: String(row.period ?? ""), value: parsed(row.value.display) });
        groups.set(name, group);
      }
      return finite([...groups.values()]);
    }
    default:
      return [];
  }
}

/** The unit of an API chart or table, such as "% of GDP". Empty when none is given. */
export function unitOf(content: WidgetContent): string {
  if (content.kind === "chart") return (content.api.content as ChartContent | null)?.y?.unit ?? "";
  if (content.kind !== "table") return "";
  return (content.api.content as TableContent | null)?.columns?.find((column) => column.key === "value")?.unit ?? "";
}

function trendOf(values: ValueGroup["values"]): number | null {
  const years = values.map((one) => (/^\d{4}$/.test(one.label) ? Number(one.label) : NaN));
  if (values.length < 3 || years.some(Number.isNaN) || new Set(years).size < years.length) return null;
  const x = years.reduce((a, b) => a + b, 0) / years.length;
  const y = values.reduce((a, one) => a + one.value, 0) / values.length;
  const across = years.reduce((a, year, i) => a + (year - x) * (values[i].value - y), 0);
  return across / years.reduce((a, year) => a + (year - x) ** 2, 0);
}

/** The summary of a group, which has at least one value. */
export function summarise({ values }: ValueGroup): Summary {
  const sorted = [...values].sort((a, b) => a.value - b.value);
  const count = sorted.length;
  const mean = sorted.reduce((sum, one) => sum + one.value, 0) / count;
  const middle = Math.floor(count / 2);
  return {
    count,
    mean,
    median: count % 2 ? sorted[middle].value : (sorted[middle - 1].value + sorted[middle].value) / 2,
    deviation: count > 1 ? Math.sqrt(sorted.reduce((sum, one) => sum + (one.value - mean) ** 2, 0) / (count - 1)) : null,
    min: sorted[0],
    max: sorted[count - 1],
    trend: trendOf(values),
  };
}

export const OPERATIONS = ["add", "subtract", "average", "minimum", "maximum"] as const;
export type Operation = (typeof OPERATIONS)[number];
/** What the widget shows: its own values, the result of an operation, or a description of the values. */
export const CALCULATION_VIEWS = ["values", ...OPERATIONS, "summary", "boxplot"] as const;
export type CalculationView = (typeof CALCULATION_VIEWS)[number];
/** One result for each label (year), across the series; or for each series (economy), across its labels. */
export type ResultPer = "label" | "series";
export type ResultChart = "bar" | "line" | "table";

/** The author's choices. Those left out, or no longer in the data, take the defaults of `resolve`. */
export interface Calculation {
  view: CalculationView;
  per?: ResultPer;
  /** Subtract: first minus second. Two series with a result per label, two labels with one per series. */
  first?: string;
  second?: string;
  chart?: ResultChart;
  /** The series (economies) left out. Kept as those out, so one added to the widget later counts. */
  without?: string[];
  /** The years used, both included. Without one, from the first or to the last year there is. */
  from?: string;
  to?: string;
}

export function isOperation(view: CalculationView): view is Operation {
  return (OPERATIONS as readonly string[]).includes(view);
}

const isYear = (label: string) => /^\d{4}$/.test(label);

/** Every label of the groups: years in order, others as they first appear. */
export function labelsOf(groups: ValueGroup[]): string[] {
  const labels = [...new Set(groups.flatMap((group) => group.values.map((one) => one.label)))];
  return labels.every(isYear) ? labels.sort() : labels;
}

export const hasYears = (groups: ValueGroup[]) => labelsOf(groups).every(isYear);

/** The part of the widget's values the author chose to calculate from. */
export function selected(all: ValueGroup[], chosen: Calculation) {
  // Choices that no longer fit the data, so that nothing is left, count as none.
  const some = all.filter((group) => !chosen.without?.includes(group.name));
  const kept = some.length > 0 ? some : all;
  const years = hasYears(all) ? labelsOf(all) : [];
  const from = chosen.from && years.includes(chosen.from) ? chosen.from : years[0];
  const to = chosen.to && years.includes(chosen.to) && chosen.to >= from ? chosen.to : years[years.length - 1];
  const inRange = kept.map((group) => ({
    ...group,
    values: years.length > 0 ? group.values.filter((one) => one.label >= from && one.label <= to) : group.values,
  }));
  return {
    groups: inRange.filter((group) => group.values.length > 0),
    /** Chosen series with no value in the chosen years. */
    empty: inRange.filter((group) => group.values.length === 0).map((group) => group.name),
    years,
    from,
    to,
    narrowed: years.length > 0 && (from !== years[0] || to !== years[years.length - 1]),
  };
}

/** The choices with every gap filled, and the options each one has in this data. */
export function resolve(groups: ValueGroup[], chosen: Calculation) {
  const labels = labelsOf(groups);
  const names = groups.map((group) => group.name);
  // A result per label needs two series to work across, and a result per series two labels.
  const pers: ResultPer[] = [...(names.length > 1 ? (["label"] as const) : []), ...(labels.length > 1 ? (["series"] as const) : [])];
  const per = chosen.per && pers.includes(chosen.per) ? chosen.per : (pers[0] ?? "series");
  const operands = per === "label" ? names : labels;
  const known = (name: string | undefined) => (name !== undefined && operands.includes(name) ? name : undefined);
  // By default the first series less the second, or the last year less the first.
  const first = known(chosen.first) ?? operands[per === "label" ? 0 : operands.length - 1];
  const second = known(chosen.second) ?? operands.find((one) => one !== first) ?? first;
  // A line joins results in order, which economies do not have.
  const charts: ResultChart[] = per === "label" ? ["bar", "line", "table"] : ["bar", "table"];
  const chart = chosen.chart && charts.includes(chosen.chart) ? chosen.chart : per === "label" && labels.every(isYear) ? "line" : "bar";
  return { per, pers, operands, first, second, chart, charts };
}

export interface CalculationResult {
  rows: { label: string; value: number }[];
  /** The rows left out, because a value they need is missing. */
  missing: string[];
  /** The series that lack some of the labels, so their result covers less than the others'. */
  partial: string[];
}

// Adding decimals in binary leaves tails such as 0.30000000000000004.
const tidy = (value: number) => Number(value.toPrecision(12));

function apply(operation: Exclude<Operation, "subtract">, values: number[]): number {
  const sum = values.reduce((total, value) => total + value, 0);
  switch (operation) {
    case "add":
      return tidy(sum);
    case "average":
      return tidy(sum / values.length);
    case "minimum":
      return Math.min(...values);
    case "maximum":
      return Math.max(...values);
  }
}

export function calculate(groups: ValueGroup[], operation: Operation, chosen: Calculation): CalculationResult {
  const { per, operands, first, second } = resolve(groups, chosen);
  const labels = labelsOf(groups);
  const at = (group: ValueGroup, label: string) => group.values.find((one) => one.label === label)?.value;
  const lines =
    per === "label"
      ? labels.map((label) => ({ label, values: groups.map((group) => at(group, label)) }))
      : groups.map((group) => ({ label: group.name, values: labels.map((label) => at(group, label)) }));
  const result: CalculationResult = { rows: [], missing: [], partial: [] };
  for (const { label, values } of lines) {
    if (operation === "subtract") {
      const a = values[operands.indexOf(first)];
      const b = values[operands.indexOf(second)];
      if (a === undefined || b === undefined) result.missing.push(label);
      else result.rows.push({ label, value: tidy(a - b) });
      continue;
    }
    const there = values.filter((value) => value !== undefined);
    // A year without every economy would look like a drop in the total, so it is left out. An
    // economy's own years differ more often; its result is kept and said to cover less.
    if (per === "label" && there.length < values.length) result.missing.push(label);
    else {
      result.rows.push({ label, value: apply(operation, there) });
      if (there.length < values.length) result.partial.push(label);
    }
  }
  return result;
}
