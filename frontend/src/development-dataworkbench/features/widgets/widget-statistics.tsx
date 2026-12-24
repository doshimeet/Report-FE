import { useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Calculator, Copy } from "lucide-react";
import { cn } from "cn";

import {
  BASES,
  BOX_PLOT_MIN,
  MOST_CORRELATED,
  arePercentages,
  correlations,
  isPercent,
  keyOf,
  CALCULATION_VIEWS,
  calculate,
  hasYears,
  isOperation,
  labelsOf,
  resolve,
  selected,
  summarise,
  unitOf,
  valueGroups,
  type Calculation,
  type Operation,
  type ValueGroup,
} from "@/development-dataworkbench/domain/statistics";
import { correlationTable, forClipboard, operationTable, summaryTable, type ResultTable } from "@/development-dataworkbench/domain/statistics-table";
import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";
import { useElementFocus } from "@/development-dataworkbench/live/element-focus";
import { useDraftStore } from "@/development-dataworkbench/state/draft-store";
import { useCalculation, useCalculations, usePlaced } from "@/development-dataworkbench/state/statistics-store";
import { useViewStore } from "@/development-dataworkbench/state/view-store";
import { axisTick } from "@/components/ui/charts/axis-ticks";
import { RawChartView } from "@/components/ui/charts/raw-chart";
import { StaticChartsContext } from "@/components/ui/charts/static-charts";
import { ClaimValue } from "@/components/ui/claim-value";
import { Button } from "@/components/ui/button";

import { BarWidgetBody } from "./bar-widget";
import { LineWidgetBody } from "./line-widget";
import { TableWidgetBody } from "./table-widget";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";
const m = messages.statistics;

const plain = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const small = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 2 });
const large = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 });
function format(value: number): string {
  const size = Math.abs(value);
  if (size >= 1e6) return large.format(value);
  return size > 0 && size < 0.1 ? small.format(value) : plain.format(value);
}

// The options of one choice. The selected one is filled with colour.
function Choices<T extends string>({
  label,
  options,
  names,
  value,
  onChoose,
}: {
  label: string;
  options: readonly T[];
  names: Record<T, string>;
  value: T;
  onChoose: (option: T) => void;
}) {
  return (
    <div className="grid gap-1.5">
      <span aria-hidden className="text-xs font-semibold text-ink-muted">
        {label}
      </span>
      <div role="group" aria-label={label} className="flex flex-wrap gap-1">
        {options.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={option === value}
            onClick={() => onChoose(option)}
            className={cn(
              "rounded-sm border border-border px-2 py-1 text-xs font-semibold",
              FOCUS,
              option === value ? "bg-primary text-primary-foreground" : "bg-card hover:bg-accent"
            )}
          >
            {names[option]}
          </button>
        ))}
      </div>
    </div>
  );
}

function Pick<T extends string>({
  label,
  options,
  names,
  value,
  onPick,
}: {
  label: string;
  options: readonly T[];
  /** What each option is called, when that is not the option itself. */
  names?: Record<T, string>;
  value: T;
  onPick: (one: T) => void;
}) {
  return (
    <label className="grid min-w-0 gap-1.5 text-xs font-semibold text-ink-muted">
      {label}
      <select
        value={value}
        onChange={(event) => onPick(event.target.value as T)}
        className="h-8 w-full rounded-md border border-input bg-background px-2 text-sm font-normal text-ink"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {names ? names[option] : option}
          </option>
        ))}
      </select>
    </label>
  );
}

// The economies that go into the calculation: any number of them, at least one.
function Economies({ names, out, onChange }: { names: string[]; out: string[]; onChange: (out: string[]) => void }) {
  const left = names.filter((name) => !out.includes(name));
  return (
    <div className="grid gap-1.5">
      <span aria-hidden className="text-xs font-semibold text-ink-muted">
        {m.economies}
      </span>
      <div role="group" aria-label={m.economies} className="flex max-h-32 flex-wrap gap-1 overflow-y-auto">
        {names.map((name) => {
          const on = left.includes(name);
          const last = on && left.length === 1;
          return (
            <button
              key={name}
              type="button"
              aria-pressed={on}
              // Still focusable, so the keyboard does not lose its place on it.
              aria-disabled={last || undefined}
              onClick={() => {
                if (!last) onChange(on ? [...out, name] : out.filter((one) => one !== name));
              }}
              className={cn(
                "rounded-sm border border-border px-2 py-1 text-start text-xs font-semibold aria-disabled:cursor-not-allowed",
                FOCUS,
                on ? "bg-primary text-primary-foreground" : "bg-card hover:bg-accent"
              )}
            >
              {name}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const NO_CHOICE: Calculation = { view: "values" };

const perNames = (groups: ValueGroup[]) => ({ label: hasYears(groups) ? m.eachYear : m.eachCategory, series: m.eachEconomy });

/** The settings of a widget's calculation: in its properties. */
function StatisticsSettings({ widget, all }: { widget: WidgetModel; all: ValueGroup[] }) {
  const chosen = useCalculation(widget.id);
  const set = useCalculations((state) => state.set);
  const { groups, years, from, to } = selected(all, chosen);
  const names = all.map((group) => group.name);
  const { view } = chosen;
  const now = resolve(groups, chosen);
  const change = (patch: Partial<Calculation>) => set(widget.id, patch);
  // Picking the value the other side has swaps the two.
  const pick = (side: "first" | "second", one: string) => {
    const other = side === "first" ? "second" : "first";
    change({ [side]: one, [other]: now[other] === one ? now[side] : now[other] });
  };
  // One value has nothing to be added to or taken from.
  // One series has nothing to correlate with.
  const views = CALCULATION_VIEWS.filter((one) =>
    isOperation(one) ? resolve(all, NO_CHOICE).pers.length > 0 : one !== "correlation" || all.length > 1
  );
  const several = now.per === "label" ? labelsOf(groups).length > 1 : groups.length > 1;
  return (
    <>
      <Pick label={m.calculation} options={views} names={m.views} value={view} onPick={(one) => change({ view: one })} />
      {view !== "values" && names.length > 1 ? (
        <Economies names={names} out={chosen.without ?? []} onChange={(without) => change({ without })} />
      ) : null}
      {view !== "values" && years.length > 1 ? (
        <div className="grid grid-cols-2 gap-2">
          <Pick label={m.firstYear} options={years.filter((year) => year <= to)} value={from} onPick={(year) => change({ from: year })} />
          <Pick label={m.lastYear} options={years.filter((year) => year >= from)} value={to} onPick={(year) => change({ to: year })} />
        </div>
      ) : null}
      {view === "correlation" && years.length > 1 ? (
        <Choices label={m.basis} options={BASES} names={m.bases} value={chosen.basis ?? "values"} onChoose={(basis) => change({ basis })} />
      ) : null}
      {isOperation(view) ? (
        <>
          {now.pers.length > 1 ? (
            // The two sides of a subtraction are economies in one case and years in the other.
            <Choices
              label={m.resultFor}
              options={now.pers}
              names={perNames(groups)}
              value={now.per}
              onChoose={(per) => change({ per, first: undefined, second: undefined })}
            />
          ) : null}
          {view === "subtract" && now.operands.length > 1 ? (
            <div className="grid grid-cols-2 gap-2">
              <Pick label={m.from} options={now.operands} value={now.first} onPick={(one) => pick("first", one)} />
              <Pick label={m.take} options={now.operands} value={now.second} onPick={(one) => pick("second", one)} />
            </div>
          ) : null}
          {several ? (
            <Choices label={m.showAs} options={now.charts} names={m.charts} value={now.chart} onChoose={(chart) => change({ chart })} />
          ) : null}
        </>
      ) : null}
    </>
  );
}

/** Calculate in the properties of a chart or table. The result is worked out here, and the widget keeps its own
 *  chart or table until the author puts the result there (owner request 2026-12-24). Nothing for a widget with no values. */
export function StatisticsProperties({ widget }: { widget: WidgetModel }) {
  const all = useMemo(() => valueGroups(widget.content), [widget.content]);
  const { placed, ...chosen } = useCalculation(widget.id);
  const place = useCalculations((state) => state.place);
  const asked = useCalculations((state) => state.asked === widget.id);
  const section = useRef<HTMLElement>(null);
  // Opened from the widget's Calculate button: its settings come into view and take the focus.
  useEffect(() => {
    if (!asked || !section.current) return;
    section.current.scrollIntoView({ block: "start" });
    section.current.querySelector("select")?.focus({ preventScroll: true });
    useCalculations.getState().ask(null);
  }, [asked]);
  if (all.length === 0) return null;
  const same = placed !== undefined && JSON.stringify(placed) === JSON.stringify(chosen);
  const some = chosen.view !== "values";
  return (
    <section ref={section} aria-label={m.calculate} className="grid gap-3 border-t border-line px-4 py-4">
      <h3 className="flex items-center gap-1.5 text-[0.9375rem] font-semibold text-ink-heading">
        <Calculator aria-hidden className="size-4 shrink-0" />
        {m.calculate}
      </h3>
      <StatisticsSettings widget={widget} all={all} />
      {some ? (
        <div role="group" aria-label={m.result} className="min-w-0 rounded-lg border border-line bg-card p-3">
          <Calculated widget={widget} all={all} chosen={chosen} fixed />
        </div>
      ) : null}
      {some || placed ? (
        <div className="grid gap-1.5">
          <div className="flex flex-wrap gap-1.5">
            {some && !same ? (
              <Button type="button" size="sm" onClick={() => place(widget.id, true)}>
                {placed ? m.update : m.place}
              </Button>
            ) : null}
            {placed ? (
              <Button type="button" size="sm" variant="outline" onClick={() => place(widget.id, false)}>
                {m.takeOut}
              </Button>
            ) : null}
          </div>
          <p role="status" className="text-xs text-ink-muted">
            {same ? m.placed : placed ? m.placedOther(m.views[placed.view]) : m.notPlaced}
          </p>
        </div>
      ) : null}
    </section>
  );
}

/** The Calculate button of a chart or table on the canvas. It opens the settings in Properties. Not in the print copy,
 *  nor where there is no Properties, as in a chat reply. */
export function StatisticsControls({ widget }: { widget: WidgetModel }) {
  const { view } = usePlaced(widget.id);
  const { widgetId, at } = keyOf(widget.id);
  const onCanvas = useDraftStore((state) => state.widgets.some((one) => one.id === widgetId));
  // Not useChartAnimation: that turns false once a chart has grown in, which took the button away.
  const onScreen = !useContext(StaticChartsContext);
  const all = useMemo(() => valueGroups(widget.content), [widget.content]);
  if (!onScreen || !onCanvas || all.length === 0) return null;
  return (
    <button
      type="button"
      data-print-hide
      onClick={(event) => {
        event.stopPropagation();
        useViewStore.getState().select(widgetId);
        if (at !== null) useElementFocus.getState().pick(widgetId, at);
        useCalculations.getState().ask(widget.id);
        useViewStore.getState().setPropertiesOpen(true);
      }}
      className={cn(
        "nodrag inline-flex w-fit items-center gap-1 self-start rounded-sm border border-border bg-card px-2 py-0.5 text-xs font-semibold hover:bg-accent",
        FOCUS
      )}
    >
      <Calculator aria-hidden className="size-3.5 shrink-0" />
      {view === "values" ? m.calculate : m.calculating(m.views[view])}
    </button>
  );
}

// What was calculated, in words: "Kenya minus Uganda, for each year".
function described(groups: ValueGroup[], operation: Operation, chosen: Calculation): string {
  const { per, operands, first, second } = resolve(groups, chosen);
  const of =
    per === "series" && operands.length > 2 && hasYears(groups)
      ? m.range(operands[0], operands[operands.length - 1])
      : operands.join(", ");
  const what = operation === "subtract" ? m.minus(first, second) : m.of[operation](of);
  if (per === "series" && groups.length === 1) return groups[0].name ? m.forOne(what, groups[0].name) : what;
  return m.forEach(what, perNames(groups)[per]);
}

function Result({ widget, groups, operation, chosen, fixed }: { widget: WidgetModel; groups: ValueGroup[]; operation: Operation; chosen: Calculation; fixed: boolean }) {
  const { chart, first, second } = resolve(groups, chosen);
  const { rows, missing, partial } = useMemo(() => calculate(groups, operation, chosen), [groups, operation, chosen]);
  const data = rows.map((row) => ({ ...row, label: row.label || m.value }));
  const text = described(groups, operation, chosen);
  const unit = unitOf(widget.content);
  if (operation === "subtract" && first === second) return <p className="text-sm text-ink-muted">{m.needsTwo}</p>;
  // The chart is named after what it draws, not after the values it came from.
  const drawn: WidgetModel = {
    ...widget,
    title: text,
    content: { kind: chart === "table" ? "datatable" : chart, data },
  };
  return (
    <>
      <p className="text-sm font-semibold text-ink">{unit ? m.withUnit(text, unit) : text}</p>
      {rows.length === 0 ? (
        <p className="text-sm text-ink-muted">{m.noResult}</p>
      ) : rows.length === 1 ? (
        <p className="text-3xl font-semibold text-ink-heading">
          <ClaimValue value={rows[0].value} display={format(rows[0].value)} />
        </p>
      ) : chart === "table" ? (
        <div className="shrink-0">
          <TableWidgetBody widget={drawn} />
        </div>
      ) : (
        <div className={fixed ? "h-52" : "min-h-48 flex-1"}>{chart === "bar" ? <BarWidgetBody widget={drawn} /> : <LineWidgetBody widget={drawn} />}</div>
      )}
      {missing.length > 0 ? <p className="text-xs text-ink-muted">{m.missing(missing.map((one) => one || m.value).join(", "))}</p> : null}
      {partial.length > 0 ? <p className="text-xs text-ink-muted">{m.partial(partial.join(", "))}</p> : null}
      {operation === "add" && isPercent(unit) ? <p className="text-xs text-ink-muted">{m.addedPercentages}</p> : null}
    </>
  );
}

function SummaryTable({ groups, title, percentages }: { groups: ValueGroup[]; title: string; percentages: boolean }) {
  const all = groups.map((group) => ({ name: group.name || m.value, ...summarise(group, percentages) }));
  const figure = (value: number | null) => (value === null ? m.none : <ClaimValue value={value} display={format(value)} />);
  const extreme = (one: { label: string; value: number }) => (
    <>
      {figure(one.value)} <span className="font-normal text-ink-muted">({one.label})</span>
    </>
  );
  type One = (typeof all)[number];
  // A statistic that none of the series has is left out.
  const some = (name: string, value: (one: One) => number | null) =>
    all.some((one) => value(one) !== null) ? [{ name, cell: (one: One) => figure(value(one)) }] : [];
  const rows: { name: string; cell: (one: One) => ReactNode }[] = [
    { name: m.count, cell: (one) => one.count },
    { name: m.mean, cell: (one) => figure(one.mean) },
    { name: m.median, cell: (one) => figure(one.median) },
    { name: m.deviation, cell: (one) => figure(one.deviation) },
    ...some(m.variation, (one) => one.variation),
    { name: m.min, cell: (one) => extreme(one.min) },
    { name: m.lower, cell: (one) => figure(one.lower) },
    { name: m.upper, cell: (one) => figure(one.upper) },
    { name: m.max, cell: (one) => extreme(one.max) },
    { name: m.spread, cell: (one) => figure(one.upper - one.lower) },
    ...some(m.trend, (one) => one.trend),
    ...some(m.fit, (one) => one.fit),
    ...some(m.growth, (one) => one.growth),
  ];
  return (
    <div className="shrink-0 overflow-x-auto">
      <table className="w-full border-collapse text-xs">
        <caption className="sr-only">{m.caption(title)}</caption>
        <thead>
          <tr className="align-bottom text-ink-muted">
            <th scope="col" className="py-1 pe-3 text-start font-semibold">
              {m.statistic}
            </th>
            {all.map((one, index) => (
              <th key={index} scope="col" className="py-1 ps-3 text-end font-semibold">
                {one.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name} className="border-t border-border">
              <th scope="row" className="py-0.5 pe-3 text-start font-normal whitespace-nowrap text-ink">
                {row.name}
              </th>
              {all.map((one, index) => (
                <td key={index} className="py-0.5 ps-3 text-end font-semibold whitespace-nowrap tabular-nums text-ink-heading">
                  {row.cell(one)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const BOX_TYPES = { series: "string", value: "number" } as const;
const BOX_MAPPING = { value: { value: "value" }, group: { value: "series" } };
// The whiskers reach the lowest and highest values, the same two the summary gives. With its usual
// multiplier RAWGraphs ends them at the fence (1.5 times the box), where there may be no value.
const BOX_OPTIONS = { iqrMultiplier: Number.MAX_SAFE_INTEGER, showValues: false, barsWidth: 32 };

function BoxPlot({ groups, title, percentages, fixed }: { groups: ValueGroup[]; title: string; percentages: boolean; fixed: boolean }) {
  const drawn = useMemo(() => groups.filter((group) => group.values.length >= BOX_PLOT_MIN), [groups]);
  const rows = useMemo(
    () => drawn.flatMap((group) => group.values.map(({ value }) => ({ series: group.name || m.value, value }))),
    [drawn]
  );
  const left = groups.filter((group) => !drawn.includes(group)).map((group) => group.name || m.value);
  return (
    <>
      {drawn.length > 0 ? (
        <div className={fixed ? "h-52" : "min-h-48 flex-1"}>
          <RawChartView
            chart="boxplot"
            rows={rows}
            dataTypes={BOX_TYPES}
            mapping={BOX_MAPPING}
            visualOptions={BOX_OPTIONS}
            color="var(--chart-1)"
            formatValue={axisTick}
            ariaLabel={m.boxPlotOf(title)}
            failedText={m.failed}
          />
        </div>
      ) : null}
      {/* The same figures for a screen reader (R-06). */}
      <div className="sr-only">
        <SummaryTable groups={groups} title={title} percentages={percentages} />
      </div>
      {drawn.length > 0 ? <p className="text-xs text-ink-muted">{m.boxPlotKey}</p> : null}
      {left.length > 0 ? <p className="text-xs text-ink-muted">{m.tooFew(left.join(", "), BOX_PLOT_MIN)}</p> : null}
    </>
  );
}

function CorrelationTable({ groups, chosen, title }: { groups: ValueGroup[]; chosen: Calculation; title: string }) {
  const basis = chosen.basis ?? "values";
  if (groups.length < 2) return <p className="text-sm text-ink-muted">{m.noResult}</p>;
  if (groups.length > MOST_CORRELATED) return <p className="text-sm text-ink-muted">{m.tooMany(MOST_CORRELATED)}</p>;
  return (
    <>
      <div className="shrink-0 overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <caption className="sr-only">{`${m.correlationOf(m.bases[basis])}: ${title}`}</caption>
          <thead>
            <tr className="align-bottom text-ink-muted">
              {[m.firstSeries, m.secondSeries, m.correlation, m.pairs[basis]].map((name, index) => (
                <th key={name} scope="col" className={cn("py-1 font-semibold", index > 1 ? "ps-3 text-end" : "pe-3 text-start")}>
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {correlations(groups, basis).map(({ first, second, r, count }) => (
              <tr key={`${first}\n${second}`} className="border-t border-border">
                <th scope="row" className="py-0.5 pe-3 text-start font-normal text-ink">
                  {first}
                </th>
                <td className="py-0.5 pe-3 text-start text-ink">{second}</td>
                <td className="py-0.5 ps-3 text-end font-semibold whitespace-nowrap tabular-nums text-ink-heading">
                  {r === null ? m.none : <ClaimValue value={r} display={r.toFixed(2)} />}
                </td>
                <td className="py-0.5 ps-3 text-end tabular-nums text-ink">{count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-ink-muted">{m.correlationNote[basis]}</p>
    </>
  );
}

/** The result as a table of values, or null when there is none. */
function tableOf(widget: WidgetModel, groups: ValueGroup[], chosen: Calculation): ResultTable | null {
  const { view } = chosen;
  const title = widget.title || messages.widget.untitled;
  let table: ResultTable;
  if (isOperation(view)) {
    const { per, first, second } = resolve(groups, chosen);
    if (groups.length === 0 || (view === "subtract" && first === second)) return null;
    const head = per === "series" ? m.series : hasYears(groups) ? m.year : m.category;
    table = operationTable(`${title}: ${described(groups, view, chosen)}`, head, calculate(groups, view, chosen), m);
  } else if (view === "correlation") {
    if (groups.length > MOST_CORRELATED) return null;
    const basis = chosen.basis ?? "values";
    table = correlationTable(`${title}: ${m.correlationOf(m.bases[basis]).toLowerCase()}`, correlations(groups, basis), basis, m);
  } else {
    table = summaryTable(`${title}: ${m.views[view].toLowerCase()}`, groups, arePercentages(widget), m, view === "boxplot");
  }
  return table.rows.length > 0 && table.columns.length > 1 ? table : null;
}

/** Copies the result as a table, alone or with its source. Not in the print copy. */
function CopyResult({ widget, groups, chosen, used }: { widget: WidgetModel; groups: ValueGroup[]; chosen: Calculation; used: string | null }) {
  const [said, setSaid] = useState<"copied" | "copyFailed" | null>(null);
  const table = useMemo(() => tableOf(widget, groups, chosen), [widget, groups, chosen]);
  const onScreen = !useContext(StaticChartsContext);
  if (!table || !onScreen) return null;
  const unit = unitOf(widget.content);
  const notes = [
    unit && chosen.view !== "correlation" ? m.unit(unit) : "",
    used ?? "",
    chosen.view === "correlation" ? m.correlationNote[chosen.basis ?? "values"] : isOperation(chosen.view) ? "" : m.method,
    widget.citation,
    m.note,
  ].filter(Boolean);
  const copy = async (withSource: boolean) => {
    const { text, html } = forClipboard(table, withSource ? notes : undefined);
    try {
      // With HTML it also lands as a table in a document. A browser without that gets the text.
      if (typeof ClipboardItem === "undefined") await navigator.clipboard.writeText(text);
      else {
        await navigator.clipboard.write([
          new ClipboardItem({ "text/plain": new Blob([text], { type: "text/plain" }), "text/html": new Blob([html], { type: "text/html" }) }),
        ]);
      }
      setSaid("copied");
    } catch {
      setSaid("copyFailed");
    }
    window.setTimeout(() => setSaid(null), 4000);
  };
  return (
    <div data-print-hide className="nodrag flex shrink-0 flex-wrap items-center gap-1" onPointerDown={(event) => event.stopPropagation()}>
      {[
        { label: m.copy, hint: m.copyHint, withSource: false },
        { label: m.copyAll, hint: m.copyAllHint, withSource: true },
      ].map(({ label, hint, withSource }) => (
        <button
          key={label}
          type="button"
          title={hint}
          onClick={(event) => {
            event.stopPropagation();
            void copy(withSource);
          }}
          className={cn("inline-flex items-center gap-1 rounded-sm border border-border bg-card px-2 py-0.5 text-xs font-semibold hover:bg-accent", FOCUS)}
        >
          <Copy aria-hidden className="size-3 shrink-0" />
          {label}
        </button>
      ))}
      <span role="status" className={cn("text-xs", said === "copyFailed" ? "text-error" : "text-ink-muted")}>
        {said ? m[said] : ""}
      </span>
    </div>
  );
}

/** The widget's own chart or table (`children`), or the calculation the author put in its place. */
export function StatisticsBody({ widget, children }: { widget: WidgetModel; children: ReactNode }) {
  const placed = usePlaced(widget.id);
  const all = useMemo(() => valueGroups(widget.content), [widget.content]);
  return placed.view === "values" || all.length === 0 ? children : <Calculated widget={widget} all={all} chosen={placed} />;
}

/** What is calculated from the values of a widget. */
function Calculated({
  widget,
  all,
  chosen,
  fixed = false,
}: {
  widget: WidgetModel;
  all: ValueGroup[];
  chosen: Calculation;
  /** Its charts have a height of their own, where nothing around them gives one. */
  fixed?: boolean;
}) {
  const { groups, empty, from, to, narrowed } = useMemo(() => selected(all, chosen), [all, chosen]);
  const { view } = chosen;
  const title = widget.title || messages.widget.untitled;
  const percentages = arePercentages(widget);
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", !fixed && "h-full")}>
      {/* First, so a small widget shows it without scrolling. */}
      <CopyResult widget={widget} groups={groups} chosen={chosen} used={narrowed ? m.yearsUsed(from, to) : null} />
      {groups.length === 0 ? (
        <p className="text-sm text-ink-muted">{m.noResult}</p>
      ) : isOperation(view) ? (
        <Result widget={widget} groups={groups} operation={view} chosen={chosen} fixed={fixed} />
      ) : view === "summary" ? (
        <SummaryTable groups={groups} title={title} percentages={percentages} />
      ) : view === "correlation" ? (
        <CorrelationTable groups={groups} chosen={chosen} title={title} />
      ) : (
        <BoxPlot groups={groups} title={title} percentages={percentages} fixed={fixed} />
      )}
      {empty.length > 0 ? <p className="text-xs text-ink-muted">{m.noValues(empty.map((name) => name || m.value).join(", "))}</p> : null}
      {/* An operation names its years in its heading or on its axis. */}
      {narrowed && !isOperation(view) ? <p className="text-xs text-ink-muted">{m.yearsUsed(from, to)}</p> : null}
      <p className="text-xs text-ink-muted">{m.note}</p>
    </div>
  );
}
