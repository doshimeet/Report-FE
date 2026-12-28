// Descriptive statistics of the values a chart or table widget already holds. They are calculated in
// the browser and have no claim behind them, so they are never shown as verified.

import type { ChartContent, CombinedContent, Computation, ComputeQuery, TableContent, WidgetComputation } from "@/development-dataworkbench/services";
import type { WidgetContent, WidgetModel } from "./widget";

/** The values of one series, such as one economy, in the order the widget shows them. */
export interface ValueGroup {
  name: string;
  /** claim: the claim of a figure from the API. The API can only calculate from those. */
  values: { label: string; value: number; claim?: string }[];
}

export interface Summary {
  count: number;
  mean: number;
  median: number;
  /** With n - 1. Null for a single value. */
  deviation: number | null;
  /** Coefficient of variation: the deviation over the mean. Null unless every value is above zero. */
  variation: number | null;
  /** Quartiles between the nearest two values (R's type 7), as the box plot draws them. */
  lower: number;
  upper: number;
  min: { label: string; value: number };
  max: { label: string; value: number };
  /** Least-squares change per year. Null unless every label is a different year and there are 3 or more. */
  trend: number | null;
  /** R squared of that trend. Null without one, or when every value is the same. */
  fit: number | null;
  /** Compound growth per year from the first year to the last, in percent. Null for percentages and values not above zero. */
  growth: number | null;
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
  switch (content.type) {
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
          values: one.points.map((point) => ({ label: point.x, value: point.y, claim: point.claim })),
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
        group.values.push({ label: String(row.period ?? ""), value: parsed(row.value.display), claim: row.value.claim });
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
  if (content.type === "chart") return (content.api.content as ChartContent | null)?.y?.unit ?? "";
  if (content.type !== "table") return "";
  return (content.api.content as TableContent | null)?.columns?.find((column) => column.key === "value")?.unit ?? "";
}

export const isPercent = (words: string) => /%|per ?cent/i.test(words);

/** The values are percentages, by their unit or the name of their indicator. */
export function arePercentages({ title, content }: WidgetModel): boolean {
  // A widget of one indicator can have a title of its own, so the plan is read as well.
  const plan = "api" in content ? content.api.plan : null;
  const planned = plan && !plan.elements?.some((one) => one.indicator) ? (plan.indicator.name ?? "") : "";
  const axis = content.type === "chart" ? ((content.api.content as ChartContent | null)?.y?.title ?? "") : "";
  const column = content.type === "table" ? ((content.api.content as TableContent | null)?.columns?.find((one) => one.key === "value")?.label ?? "") : "";
  return isPercent(`${title} ${planned} ${unitOf(content)} ${axis} ${column}`);
}

/** Where the calculation of an element inside a widget is kept. A widget that is one element uses its own id. */
export const elementKey = (widgetId: string, at: number) => `${widgetId}#${at}`;

/** The widget, and the element in it when there is one, that a calculation belongs to. */
export function keyOf(key: string): { widgetId: string; at: number | null } {
  const [widgetId, at] = key.split("#");
  return { widgetId, at: at === undefined ? null : Number(at) };
}

/** One chart or table of a combined widget as a widget of its own, to calculate from. Any other widget as it is. */
export function elementWidget(widget: WidgetModel, at: number): WidgetModel {
  if (!("api" in widget.content) || widget.content.api.type !== "combined") return widget;
  const { api } = widget.content;
  const element = (api.content as CombinedContent | null)?.elements[at];
  if (element?.type !== "chart" && element?.type !== "table") return widget;
  const planned = api.plan?.elements ?? [];
  const about = planned.some((one) => one.indicator) ? (planned[at]?.indicator?.name ?? api.plan?.indicator.name) : undefined;
  return {
    ...widget,
    id: elementKey(widget.id, at),
    title: about ?? widget.title,
    content: {
      type: element.type,
      api: { ...api, type: element.type, content: element.content, computations: api.computations?.filter((one) => one.element_id === element.id) },
    },
  };
}

/** Pearson's r of two lists of the same length. Null with fewer than three pairs, or when one does not vary. */
function pearson(a: number[], b: number[]): number | null {
  if (a.length < 3) return null;
  const mean = (list: number[]) => list.reduce((sum, one) => sum + one, 0) / list.length;
  const [x, y] = [mean(a), mean(b)];
  let [both, left, right] = [0, 0, 0];
  a.forEach((one, i) => {
    both += (one - x) * (b[i] - y);
    left += (one - x) ** 2;
    right += (b[i] - y) ** 2;
  });
  // Equal decimals can leave a tail in binary, which is no variation.
  const still = (sum: number, at: number) => Math.sqrt(sum / a.length) <= Math.abs(at) * 1e-12;
  if (still(left, x) || still(right, y)) return null;
  return Math.max(-1, Math.min(1, both / Math.sqrt(left * right)));
}

/** What two series are compared by: their values, or the change from the year before. */
export const BASES = ["values", "changes"] as const;
export type Basis = (typeof BASES)[number];
export interface Pair {
  first: string;
  second: string;
  r: number | null;
  /** The years, or changes, that both have. */
  count: number;
}
/** More series than this make a list too long to read. */
export const MOST_CORRELATED = 12;

function changesOf({ name, values }: ValueGroup): ValueGroup {
  const at = new Map(values.map((one) => [one.label, one.value]));
  return {
    name,
    values: values.flatMap(({ label, value }) => {
      const before = at.get(String(Number(label) - 1));
      return before === undefined ? [] : [{ label, value: value - before }];
    }),
  };
}

/** Pearson's correlation of every two series, over the labels both have. */
export function correlations(groups: ValueGroup[], basis: Basis): Pair[] {
  const used = basis === "changes" ? groups.map(changesOf) : groups;
  return used.flatMap((one, i) =>
    used.slice(i + 1).map((other) => {
      const theirs = new Map(other.values.map((value) => [value.label, value.value]));
      const shared = one.values.filter(({ label }) => theirs.has(label));
      return {
        first: one.name,
        second: other.name,
        r: pearson(shared.map(({ value }) => value), shared.map(({ label }) => theirs.get(label)!)),
        count: shared.length,
      };
    })
  );
}

function yearsOf(values: ValueGroup["values"]): number[] | null {
  const years = values.map((one) => (/^\d{4}$/.test(one.label) ? Number(one.label) : NaN));
  return years.some(Number.isNaN) || new Set(years).size < years.length ? null : years;
}

function growthOf(values: ValueGroup["values"]): number | null {
  const years = yearsOf(values);
  if (!years || years.length < 2 || values.some((one) => one.value <= 0)) return null;
  const [from, to] = [Math.min(...years), Math.max(...years)];
  const [start, end] = [from, to].map((year) => values[years.indexOf(year)].value);
  return ((end / start) ** (1 / (to - from)) - 1) * 100;
}

/** The value a share of the way through sorted values. */
function quantile(sorted: { value: number }[], share: number): number {
  const place = (sorted.length - 1) * share;
  const [low, high] = [sorted[Math.floor(place)].value, sorted[Math.ceil(place)].value];
  return low + (high - low) * (place - Math.floor(place));
}

function trendOf(values: ValueGroup["values"]): number | null {
  const years = yearsOf(values);
  if (values.length < 3 || !years) return null;
  const x = years.reduce((a, b) => a + b, 0) / years.length;
  const y = values.reduce((a, one) => a + one.value, 0) / values.length;
  const across = years.reduce((a, year, i) => a + (year - x) * (values[i].value - y), 0);
  return across / years.reduce((a, year) => a + (year - x) ** 2, 0);
}

/** The summary of a group, which has at least one value. */
export function summarise({ values }: ValueGroup, percentages = false): Summary {
  const sorted = [...values].sort((a, b) => a.value - b.value);
  const count = sorted.length;
  const mean = sorted.reduce((sum, one) => sum + one.value, 0) / count;
  const middle = Math.floor(count / 2);
  const deviation = count > 1 ? Math.sqrt(sorted.reduce((sum, one) => sum + (one.value - mean) ** 2, 0) / (count - 1)) : null;
  const trend = trendOf(values);
  const r = trend === null ? null : pearson(yearsOf(values)!, values.map((one) => one.value));
  return {
    count,
    mean,
    median: count % 2 ? sorted[middle].value : (sorted[middle - 1].value + sorted[middle].value) / 2,
    deviation,
    variation: deviation !== null && sorted[0].value > 0 ? deviation / mean : null,
    lower: quantile(sorted, 0.25),
    upper: quantile(sorted, 0.75),
    min: sorted[0],
    max: sorted[count - 1],
    trend,
    fit: r === null ? null : r ** 2,
    growth: percentages ? null : growthOf(values),
  };
}

export const OPERATIONS = ["add", "subtract", "average", "minimum", "maximum"] as const;
export type Operation = (typeof OPERATIONS)[number];
/** Only the API works these out, each result with its claim (owner request 2026-12-24). */
export const API_OPERATIONS = ["growth", "share", "rank"] as const;
export type ApiOperation = (typeof API_OPERATIONS)[number];
/** What the widget shows: its own values, the result of an operation, or a description of the values. */
export const CALCULATION_VIEWS = ["values", ...OPERATIONS, ...API_OPERATIONS, "summary", "boxplot", "correlation"] as const;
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
  /** Growth: from the year before, or from the first year to the last. */
  over?: "year" | "whole";
  /** Rank: what comes first. */
  order?: "highest" | "lowest";
  /** Correlation: of the values, or of their yearly changes. */
  basis?: Basis;
  /** The series (economies) left out. Kept as those out, so one added to the widget later counts. */
  without?: string[];
  /** The years used, both included. Without one, from the first or to the last year there is. */
  from?: string;
  to?: string;
}

export function isOperation(view: CalculationView): view is Operation {
  return (OPERATIONS as readonly string[]).includes(view);
}

export function isApiOperation(view: CalculationView): view is ApiOperation {
  return (API_OPERATIONS as readonly string[]).includes(view);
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
  // Growth is of each economy over its years. A share and a rank are among the economies of a year.
  const fixed = chosen.view === "growth" ? "series" : chosen.view === "share" || chosen.view === "rank" ? "label" : undefined;
  const per = fixed ?? (chosen.per && pers.includes(chosen.per) ? chosen.per : (pers[0] ?? "series"));
  const operands = per === "label" ? names : labels;
  const known = (name: string | undefined) => (name !== undefined && operands.includes(name) ? name : undefined);
  // By default the first series less the second, or the last year less the first.
  const first = known(chosen.first) ?? operands[per === "label" ? 0 : operands.length - 1];
  const second = known(chosen.second) ?? operands.find((one) => one !== first) ?? first;
  // A line joins results in order, which economies do not have.
  const overYears = per === "label" || (chosen.view === "growth" && chosen.over !== "whole");
  const charts: ResultChart[] = overYears ? ["bar", "line", "table"] : ["bar", "table"];
  const chart = chosen.chart && charts.includes(chosen.chart) ? chosen.chart : chosen.view === "rank" ? "table" : overYears && !fixed && labels.every(isYear) ? "line" : "bar";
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

/** The calculation as the API takes it, or null when it is not one of its operations or a value has no claim. */
export function computeQuery(groups: ValueGroup[], chosen: Calculation): ComputeQuery | null {
  const { view } = chosen;
  if (!isOperation(view) && !isApiOperation(view)) return null;
  const claims = groups.flatMap((group) => group.values.map((one) => one.claim));
  if (claims.length === 0 || claims.some((claim) => !claim)) return null;
  const { per, first, second, chart } = resolve(groups, chosen);
  // An economy is named by one of its figures: its code is not in a chart.
  const operand = (name: string) => (per === "series" ? name : (groups.find((group) => group.name === name)?.values[0]?.claim ?? null));
  return {
    operation: view,
    claim_ids: claims as string[],
    across: per === "label" ? "series" : "periods",
    over: view === "growth" ? (chosen.over ?? "year") : null,
    order: view === "rank" ? (chosen.order ?? "highest") : null,
    first: view === "subtract" ? operand(first) : null,
    second: view === "subtract" ? operand(second) : null,
    chart,
  };
}

/** A computation the API gave, as it takes it. */
export const queryOf = (one: Computation): ComputeQuery => ({
  operation: one.operation,
  claim_ids: one.inputs,
  across: one.across,
  over: one.over,
  order: one.order,
  first: one.first?.id ?? null,
  second: one.second?.id ?? null,
  chart: one.chart,
});

/** Two computations that ask for the same thing. Their IDs differ when one of them is in no report yet. */
export function sameComputation(a: Computation | undefined, b: Computation | undefined): boolean {
  const said = (one: Computation) => JSON.stringify({ ...queryOf(one), claim_ids: [...one.inputs].sort() });
  return a === b || (a !== undefined && b !== undefined && said(a) === said(b));
}

/** What a chart or table of the API shows in place of its own figures. Undefined for its own figures. */
export function computationOf({ content }: WidgetModel): WidgetComputation | undefined {
  return content.type === "chart" || content.type === "table" ? content.api.computations?.[0] : undefined;
}

/** The author's choices behind a computation, for a browser that does not have them. */
export function choicesOf(one: Computation, groups: ValueGroup[]): Calculation {
  const used = new Set(one.inputs);
  const without = groups.filter((group) => !group.values.some(({ claim }) => claim && used.has(claim))).map((group) => group.name);
  return {
    view: one.operation,
    per: one.across === "series" ? "label" : "series",
    ...(one.first && one.second ? { first: one.first.name, second: one.second.name } : {}),
    ...(one.chart ? { chart: one.chart } : {}),
    ...(one.over ? { over: one.over } : {}),
    ...(one.order ? { order: one.order } : {}),
    ...(without.length > 0 ? { without } : {}),
    from: one.periods[0],
    to: one.periods[one.periods.length - 1],
  };
}

/** The results as series to draw: over the years, or with one result each, over the economies. */
export function computedSeries({ series }: Computation, all: string) {
  const single = series.every((one) => one.points.length === 1 && one.points[0].period.includes("/"));
  const mark = ({ claim, display, verified }: Computation["series"][number]["points"][number]) => ({ claim, display, verified });
  if (single) return [{ name: "", data: series.map((one) => ({ label: one.name ?? all, value: one.points[0].value, mark: mark(one.points[0]) })) }];
  return series.map((one) => ({ name: one.name ?? "", data: one.points.map((point) => ({ label: point.period, value: point.value, mark: mark(point) })) }));
}
