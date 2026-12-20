import { useMemo, type ReactNode } from "react";
import { Calculator, ChevronDown } from "lucide-react";
import { cn } from "cn";

import {
  BOX_PLOT_MIN,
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
import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";
import { useCalculation, useCalculations } from "@/development-dataworkbench/state/statistics-store";
import { axisTick } from "@/components/ui/charts/axis-ticks";
import { RawChartView } from "@/components/ui/charts/raw-chart";
import { useChartAnimation } from "@/components/ui/charts/static-charts";
import { ClaimValue } from "@/components/ui/claim-value";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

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

/** The settings of a widget's calculation: in the Calculate menu on the widget and in its properties. */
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
  const views = CALCULATION_VIEWS.filter((one) => !isOperation(one) || resolve(all, NO_CHOICE).pers.length > 0);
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

/** Calculate in the properties of a chart or table (owner request 2026-12-20). It is the same choice as in
 *  the menu on the widget, so each follows the other. Nothing for a widget with no values. */
export function StatisticsProperties({ widget }: { widget: WidgetModel }) {
  const all = useMemo(() => valueGroups(widget.content), [widget.content]);
  if (all.length === 0) return null;
  return (
    <section aria-label={m.calculate} className="grid gap-3 rounded-md border border-border bg-card p-3">
      <h3 className="flex items-center gap-1.5 text-sm font-semibold text-ink-heading">
        <Calculator aria-hidden className="size-4 shrink-0" />
        {m.calculate}
      </h3>
      <StatisticsSettings widget={widget} all={all} />
    </section>
  );
}

/** The Calculate button of a chart or table, with its settings. Not in the print copy. */
export function StatisticsControls({ widget }: { widget: WidgetModel }) {
  const { view } = useCalculation(widget.id);
  const onScreen = useChartAnimation();
  const all = useMemo(() => valueGroups(widget.content), [widget.content]);
  if (!onScreen || all.length === 0) return null;
  return (
    <Popover>
      <PopoverTrigger
        data-print-hide
        onClick={(event) => event.stopPropagation()}
        className={cn(
          "nodrag inline-flex w-fit items-center gap-1 self-start rounded-sm border border-border px-2 py-0.5 text-xs font-semibold",
          FOCUS,
          view === "values" ? "bg-card hover:bg-accent" : "bg-primary text-primary-foreground"
        )}
      >
        <Calculator aria-hidden className="size-3.5 shrink-0" />
        {view === "values" ? m.calculate : m.calculating(m.views[view])}
        <ChevronDown aria-hidden className="size-3.5 shrink-0" />
      </PopoverTrigger>
      <PopoverContent
        // Beside the widget, so the result shows while the choices are made.
        side="left"
        align="start"
        sideOffset={16}
        aria-label={m.calculate}
        // Drawn outside the canvas, but its events still reach the widget it belongs to.
        onClick={(event) => event.stopPropagation()}
        onPointerDown={(event) => event.stopPropagation()}
        onKeyDown={(event) => event.stopPropagation()}
        className="nodrag nopan nowheel grid gap-3"
      >
        <StatisticsSettings widget={widget} all={all} />
      </PopoverContent>
    </Popover>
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

function Result({ widget, groups, operation, chosen }: { widget: WidgetModel; groups: ValueGroup[]; operation: Operation; chosen: Calculation }) {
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
        <div className="min-h-48 flex-1">{chart === "bar" ? <BarWidgetBody widget={drawn} /> : <LineWidgetBody widget={drawn} />}</div>
      )}
      {missing.length > 0 ? <p className="text-xs text-ink-muted">{m.missing(missing.map((one) => one || m.value).join(", "))}</p> : null}
      {partial.length > 0 ? <p className="text-xs text-ink-muted">{m.partial(partial.join(", "))}</p> : null}
      {operation === "add" && /%|per ?cent/i.test(unit) ? <p className="text-xs text-ink-muted">{m.addedPercentages}</p> : null}
    </>
  );
}

function SummaryTable({ groups, title }: { groups: ValueGroup[]; title: string }) {
  const all = groups.map((group) => ({ name: group.name || m.value, ...summarise(group) }));
  const figure = (value: number | null) => (value === null ? m.none : <ClaimValue value={value} display={format(value)} />);
  const extreme = (one: { label: string; value: number }) => (
    <>
      {figure(one.value)} <span className="font-normal text-ink-muted">({one.label})</span>
    </>
  );
  const rows: { name: string; cell: (one: (typeof all)[number]) => ReactNode }[] = [
    { name: m.count, cell: (one) => one.count },
    { name: m.mean, cell: (one) => figure(one.mean) },
    { name: m.median, cell: (one) => figure(one.median) },
    { name: m.deviation, cell: (one) => figure(one.deviation) },
    { name: m.min, cell: (one) => extreme(one.min) },
    { name: m.max, cell: (one) => extreme(one.max) },
    ...(all.some((one) => one.trend !== null) ? [{ name: m.trend, cell: (one: (typeof all)[number]) => figure(one.trend) }] : []),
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

function BoxPlot({ groups, title }: { groups: ValueGroup[]; title: string }) {
  const drawn = useMemo(() => groups.filter((group) => group.values.length >= BOX_PLOT_MIN), [groups]);
  const rows = useMemo(
    () => drawn.flatMap((group) => group.values.map(({ value }) => ({ series: group.name || m.value, value }))),
    [drawn]
  );
  const left = groups.filter((group) => !drawn.includes(group)).map((group) => group.name || m.value);
  return (
    <>
      {drawn.length > 0 ? (
        <div className="min-h-48 flex-1">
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
        <SummaryTable groups={groups} title={title} />
      </div>
      {drawn.length > 0 ? <p className="text-xs text-ink-muted">{m.boxPlotKey}</p> : null}
      {left.length > 0 ? <p className="text-xs text-ink-muted">{m.tooFew(left.join(", "), BOX_PLOT_MIN)}</p> : null}
    </>
  );
}

/** The widget's own chart or table (`children`), or what is calculated from it. */
export function StatisticsBody({ widget, children }: { widget: WidgetModel; children: ReactNode }) {
  const chosen = useCalculation(widget.id);
  const all = useMemo(() => valueGroups(widget.content), [widget.content]);
  const { groups, empty, from, to, narrowed } = useMemo(() => selected(all, chosen), [all, chosen]);
  const { view } = chosen;
  if (view === "values" || all.length === 0) return children;
  const title = widget.title || messages.widget.untitled;
  return (
    <div className="flex h-full flex-col gap-2">
      {groups.length === 0 ? (
        <p className="text-sm text-ink-muted">{m.noResult}</p>
      ) : isOperation(view) ? (
        <Result widget={widget} groups={groups} operation={view} chosen={chosen} />
      ) : view === "summary" ? (
        <SummaryTable groups={groups} title={title} />
      ) : (
        <BoxPlot groups={groups} title={title} />
      )}
      {empty.length > 0 ? <p className="text-xs text-ink-muted">{m.noValues(empty.map((name) => name || m.value).join(", "))}</p> : null}
      {/* An operation names its years in its heading or on its axis. */}
      {narrowed && !isOperation(view) ? <p className="text-xs text-ink-muted">{m.yearsUsed(from, to)}</p> : null}
      <p className="text-xs text-ink-muted">{m.note}</p>
    </div>
  );
}
