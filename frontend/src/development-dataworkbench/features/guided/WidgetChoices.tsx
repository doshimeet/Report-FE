import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ChevronRight, CircleAlert, Plus, Trash2 } from "lucide-react";
import { cn } from "cn";

import { kindProblem, type IndicatorData } from "@/development-dataworkbench/domain/data-shape";
import { MAX_STRUCTURES, indicatorsOf, kindsOf, structureProblem, type ElementKind, type WidgetStructure } from "@/development-dataworkbench/domain/widget-structure";
import { SUGGESTION_THEMES, type WidgetSuggestion } from "@/development-dataworkbench/domain/widget-suggestions";
import { PartsView } from "@/development-dataworkbench/features/widget-builder/PartsView";
import { partNames, structureName } from "@/development-dataworkbench/features/widget-builder/names";
import styles from "@/development-dataworkbench/live/generation.module.css";
import { messages } from "@/development-dataworkbench/platform/messages";
import type { SavedWidget } from "@/development-dataworkbench/state/saved-widgets-store";
import { Button } from "@/components/ui/button";

import { ActionMenu, type MenuAction } from "./ActionMenu";
import { DisclosureRow, ROWS, ROW_TRIGGER, RowWords } from "./DisclosureRow";
import { WidgetCanvas } from "./WidgetCanvas";
import type { DataState } from "./use-data-check";

const b = messages.widgetBuilder;
const GROUP = "text-base font-semibold text-ink-heading";
const HINT = "text-sm text-ink-muted";

/** What a widget is called, and what it holds: "GDP growth, Inflation" and "Line chart, Text". */
const wordsOf = (widget: WidgetStructure) => ({
  title: widget.title.trim() || indicatorsOf(widget).join(", ") || b.untitled,
  detail: partNames(widget.elements) || b.composer.nothing,
});

/** The row of a widget that is not complete: a red bar at its start, beside the words that say so (R-20). */
const BROKEN = "bg-error/5 shadow-[inset_3px_0_0_var(--color-error)]";

const rowId = (id: string) => `guided-widget-${id}`;

/** What each indicator can be shown as, and which one a new element starts with. */
function fitting(data: readonly IndicatorData[], indicators: readonly string[]) {
  const valuesOf = (name: string) => {
    const one = data.find((entry) => entry.indicator === name);
    return one?.status === "ready" ? one.values : null;
  };
  const allowed = (kind: ElementKind, name: string) => {
    const values = valuesOf(name);
    return values === null || kindProblem(kind, values) === null;
  };
  const indicatorFor = (kind: ElementKind, preferred?: string | null) => {
    const possible = indicators.filter((name) => allowed(kind, name));
    if (preferred && possible.includes(preferred)) return preferred;
    // One that has values comes first.
    return possible.find((name) => (valuesOf(name)?.series.length ?? 0) > 0) ?? possible[0] ?? null;
  };
  return { allowed, indicatorFor };
}

// The guided flow's Widgets step (owner requests 2026-12-20 and 21): a place to build. It has the
// widgets, the open one drawn as it will be in the report, and a blank one with a plus to start another.
// Elements are added inside the open widget. Under them, suggested widgets as closed lines. Each list is
// one frame with a line between its rows, and each row has one menu. How far the data has come is a status
// beside the step (DataStatus). The widgets go on the pages in their order.
export function WidgetChoices({
  widgets,
  onChange,
  suggestions,
  thinking,
  dataCheck,
  indicators,
  saved,
  onSave,
  error,
}: {
  /** The widgets of the report. */
  widgets: readonly WidgetStructure[];
  onChange: (next: WidgetStructure[]) => void;
  suggestions: readonly WidgetSuggestion[];
  /** The AI model is choosing them. */
  thinking: boolean;
  dataCheck: DataState;
  indicators: readonly string[];
  saved: readonly SavedWidget[];
  onSave: (widget: Omit<SavedWidget, "id">) => void;
  /** Continue was pressed with no widget, or with one that is not complete. */
  error: boolean;
}) {
  const { data } = dataCheck;
  /** The widget that is open. One at a time, so the list stays short. */
  const [openId, setOpenId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  /** The widget whose control takes the focus once it is drawn: it was just made, opened or closed. */
  const focusOn = useRef<string | null>(null);
  /** What stops each widget from being built. It is shown once Continue was pressed. */
  const problems = widgets.map((widget) => (error ? structureProblem(kindsOf(widget)) : null));
  const full = widgets.length >= MAX_STRUCTURES;
  const loading = data.some((one) => one.status === "loading") || thinking;
  const { allowed, indicatorFor } = fitting(data, indicators);
  // It comes into view, after the widget that was open has closed, which moves this one up.
  useEffect(() => {
    if (focusOn.current === null) return;
    const control = document.getElementById(rowId(focusOn.current));
    if (!control) return;
    focusOn.current = null;
    control.focus({ preventScroll: true });
    const frame = requestAnimationFrame(() => control.closest("li")?.scrollIntoView({ block: "nearest" }));
    return () => cancelAnimationFrame(frame);
  }, [widgets, openId]);
  const add = (widget: WidgetStructure) => {
    onChange([...widgets, widget]);
    setNote(b.added(widgets.length + 1));
  };
  const create = (title: string, elements: WidgetStructure["elements"]) => {
    const id = crypto.randomUUID();
    focusOn.current = id;
    add({ id, title, elements });
    setOpenId(id);
  };
  const show = (id: string, open: boolean) => {
    focusOn.current = id;
    setOpenId(open ? id : null);
  };
  const opened = widgets.findIndex((one) => one.id === openId);
  /** Puts an element in the open widget, with the indicator of the one above it. */
  const addElement = (kind: ElementKind) => {
    if (opened < 0) return;
    const widget = widgets[opened];
    const last = widget.elements.findLast((part) => part.indicator !== null)?.indicator;
    onChange(widgets.map((one) => (one === widget ? { ...one, elements: [...one.elements, { type: kind, indicator: indicatorFor(kind, last) }] } : one)));
    setNote(b.composer.placed(messages.kinds[kind].label, opened + 1));
  };
  const remove = (id: string) => {
    onChange(widgets.filter((one) => one.id !== id));
    setNote(b.removed);
  };
  const move = (at: number, to: number) => {
    const next = [...widgets];
    [next[at], next[to]] = [next[to], next[at]];
    onChange(next);
    setNote(b.moved(to + 1));
  };
  return (
    <>
      <section
        id="guided-widgets"
        tabIndex={-1}
        aria-labelledby="guided-create"
        aria-describedby={error ? "guided-widgets-error" : undefined}
        className="min-w-0 outline-none"
      >
        <h2 id="guided-create" className="sr-only">
          {b.composer.heading}
        </h2>
        {error ? (
          <p id="guided-widgets-error" role="alert" className="mb-3 text-sm font-semibold text-error">
            {widgets.length === 0 ? b.noneError : b.brokenError(problems.flatMap((problem, at) => (problem ? [at + 1] : [])))}
          </p>
        ) : null}
        <section aria-label={b.inReport(widgets.length)} className="min-w-0">
          <ol className={cn(ROWS, widgets.length === 0 && "hidden")}>
            {widgets.map((widget, at) => {
              const name = b.numbered(at + 1);
              const problem = problems[at];
              const actions: MenuAction[] = [
                ...(widgets.length > 1
                  ? [
                      { label: b.composer.moveUp, icon: ArrowUp, onSelect: () => move(at, at - 1), disabled: at === 0 },
                      { label: b.composer.moveDown, icon: ArrowDown, onSelect: () => move(at, at + 1), disabled: at === widgets.length - 1 },
                    ]
                  : []),
                { label: b.composer.remove, icon: Trash2, onSelect: () => remove(widget.id), destructive: true },
              ];
              if (widget.id === openId)
                return (
                  <li key={widget.id} className={cn("min-w-0 scroll-my-4", problem && BROKEN)}>
                    <WidgetCanvas
                      problem={problem}
                      widget={widget}
                      name={name}
                      triggerId={rowId(widget.id)}
                      onChange={(next) => onChange(widgets.map((one) => (one.id === widget.id ? next : one)))}
                      onClose={() => show(widget.id, false)}
                      actions={actions}
                      data={data}
                      indicators={indicators}
                      allowed={allowed}
                      onAdd={addElement}
                      canAdd={(kind) => indicatorFor(kind) !== null}
                      onSave={() => {
                        const elements = kindsOf(widget);
                        onSave({ title: widget.title, elements });
                        setNote(b.savedNote(structureName({ title: widget.title, elements })));
                      }}
                    />
                  </li>
                );
              return (
                <li key={widget.id} className={cn("flex min-w-0 scroll-my-4 items-center pe-3", problem && BROKEN)}>
                  <button id={rowId(widget.id)} type="button" aria-expanded={false} onClick={() => show(widget.id, true)} className={ROW_TRIGGER}>
                    <ChevronRight aria-hidden className="size-4 shrink-0 text-ink-muted" />
                    <RowWords name={name} {...wordsOf(widget)} />
                    {problem ? (
                      <span className="inline-flex shrink-0 items-center gap-1.5 text-[0.8125rem] font-semibold text-error">
                        <CircleAlert aria-hidden className="size-4" />
                        {b.flags[problem]}
                      </span>
                    ) : null}
                  </button>
                  <ActionMenu label={b.composer.optionsOf(name)} actions={actions} />
                </li>
              );
            })}
          </ol>
          {/* The blank widget: always there, so another can be started. */}
          <button
            type="button"
            disabled={full || indicators.length === 0}
            onClick={() => create("", [])}
            className={cn(
              "flex w-full cursor-pointer items-center justify-center gap-2 rounded-[var(--widget-radius)] border border-dashed border-line-strong/70 text-sm font-semibold text-ink-heading transition-colors",
              "enabled:hover:border-chosen enabled:hover:bg-tint enabled:hover:text-chosen disabled:cursor-not-allowed disabled:opacity-60",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid",
              widgets.length === 0 ? "min-h-56 flex-col gap-3" : "mt-3 min-h-12"
            )}
          >
            {widgets.length === 0 ? (
              <span aria-hidden className="grid size-11 place-items-center rounded-full bg-tint text-chosen">
                <Plus className="size-5" />
              </span>
            ) : (
              <Plus aria-hidden className="size-4" />
            )}
            {b.composer.heading}
          </button>
          {saved.length > 0 ? (
            <div role="group" aria-label={b.composer.saved} className="mt-2.5 flex min-w-0 flex-wrap items-center gap-1.5">
              <p className="me-1 text-xs font-medium text-ink-muted">{b.composer.saved}</p>
              {saved.map((one) => (
                <Button
                  key={one.id}
                  type="button"
                  variant="outline"
                  size="sm"
                  className="max-w-full pointer-coarse:min-h-11"
                  disabled={full || indicators.length === 0}
                  onClick={() => create(one.title, one.elements.map((kind) => ({ type: kind, indicator: kind === "image" ? null : (indicatorFor(kind) ?? indicators[0]) })))}
                >
                  <span className="truncate">{structureName(one)}</span>
                </Button>
              ))}
            </div>
          ) : null}
          {indicators.length === 0 || full || widgets.length > 0 ? (
            <p className="mt-3 text-xs leading-5 text-ink-muted">
              {indicators.length === 0 ? b.composer.noIndicator : full ? b.fullReport(MAX_STRUCTURES) : b.composer.filledLater}
            </p>
          ) : null}
          <p role="status" className="sr-only">
            {note}
          </p>
        </section>
      </section>

      <section aria-labelledby="guided-suggested" className="min-w-0">
        <h2 id="guided-suggested" className={GROUP}>
          {b.suggested.heading}
        </h2>
        {suggestions.length === 0 ? <p className={`mt-1 ${HINT}`}>{thinking ? b.suggested.thinking : loading ? b.suggested.waiting : b.suggested.none}</p> : null}
        {/* The rows to come, so the step keeps its place while the data is on its way. */}
        {loading && suggestions.length === 0 ? (
          <ul aria-hidden className={cn("mt-3", ROWS)}>
            {[52, 38, 46].map((width) => (
              <li key={width} className="flex min-h-12 items-center gap-3 px-4">
                <span className="size-4 shrink-0 rounded-[4px] bg-surface-2" />
                <span className={cn("h-3 rounded-full bg-surface-2", styles.making)} style={{ width: `${width}%` }} />
              </li>
            ))}
          </ul>
        ) : null}
        {/* By what they are made of: figures, texts and maps (owner request 2026-12-23). */}
        {SUGGESTION_THEMES.map((theme) => {
          const ofTheme = suggestions.filter((one) => one.theme === theme);
          if (ofTheme.length === 0) return null;
          return (
            <section key={theme} aria-labelledby={`guided-suggested-${theme}`} className="mt-4 min-w-0">
              <h3 id={`guided-suggested-${theme}`} className="mb-2 text-[0.8125rem] font-medium text-ink-muted">
                {b.suggested.themes[theme]}
              </h3>
              <ul className={ROWS}>
                {ofTheme.map((one) => {
                  const { widget } = one;
                  const name = b.suggested.numbered(suggestions.indexOf(one) + 1);
                  const added = widgets.some(({ id }) => id === widget.id);
                  return (
                    <DisclosureRow
                      key={widget.id}
                      name={name}
                      {...wordsOf(widget)}
                      level={4}
                      actions={
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className={cn("shrink-0 pointer-coarse:min-h-11", added ? "text-ink-muted" : "text-chosen")}
                          disabled={!added && full}
                          aria-label={added ? b.suggested.removeLabel(name) : b.suggested.addLabel(name)}
                          onClick={() => (added ? remove(widget.id) : add(widget))}
                        >
                          {added ? null : <Plus aria-hidden />}
                          {added ? b.suggested.remove : b.suggested.add}
                        </Button>
                      }
                    >
                      <PartsView widget={widget} data={data} />
                    </DisclosureRow>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </section>
    </>
  );
}
