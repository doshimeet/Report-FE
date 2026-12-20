import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";

import { indicatorWithData } from "@/development-dataworkbench/domain/data-shape";
import {
  MAX_STRUCTURES,
  STARTERS,
  STARTER_IDS,
  structureProblem,
  type ElementKind,
  type WidgetStructure,
} from "@/development-dataworkbench/domain/widget-structure";
import { StructurePreview } from "@/development-dataworkbench/features/widget-builder/StructurePreview";
import { WidgetBuilder } from "@/development-dataworkbench/features/widget-builder/WidgetBuilder";
import { elementNames, structureName } from "@/development-dataworkbench/features/widget-builder/names";
import { messages } from "@/development-dataworkbench/platform/messages";
import type { SavedWidget } from "@/development-dataworkbench/state/saved-widgets-store";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import { DataFound } from "./DataFound";
import type { DataCheckState } from "./use-data-check";

const b = messages.widgetBuilder;
const g = messages.guidedFlow;
const GROUP = "text-base font-semibold text-ink-heading";
const ICON = "pointer-coarse:size-11";
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

/** A structure to start a widget from. */
function StartCard({ title, text, elements, disabled, onAdd }: { title: string; text: string; elements: readonly ElementKind[]; disabled: boolean; onAdd: () => void }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onAdd}
      className={`flex h-full w-full items-center gap-3 rounded-sm border border-line bg-card p-2.5 text-start transition-colors hover:border-line-strong hover:bg-tint-hover disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`}
    >
      {elements.length > 0 ? (
        <StructurePreview elements={elements} className="w-14 shrink-0 gap-1 p-1.5" />
      ) : (
        <span aria-hidden className="grid h-14 w-14 shrink-0 place-items-center rounded-sm border border-dashed border-line-strong text-ink-muted">
          <Plus className="size-4" />
        </span>
      )}
      <span className="min-w-0">
        <span className="block text-sm leading-snug font-semibold break-words text-ink-heading">{title}</span>
        <span className="block text-xs leading-5 text-ink-muted">{text}</span>
      </span>
    </button>
  );
}

// The guided flow's Widgets step, in place of the page templates (owner request 2026-12-20). The widgets
// the data calls for are there already, so Continue works at once. Each card is one widget, drawn small
// with its elements inside it; it is put together in a dialog, so the cards stay where they are. A new
// one starts from a structure, a saved widget or nothing. They go on the pages in this order.
export function WidgetChoices({
  widgets,
  onChange,
  changed,
  dataCheck,
  onCheckAgain,
  onSkipCheck,
  indicators,
  saved,
  onSave,
  error,
}: {
  widgets: readonly WidgetStructure[];
  /** Null goes back to the suggested widgets. */
  onChange: (next: WidgetStructure[] | null) => void;
  /** The person changed the suggested widgets. */
  changed: boolean;
  dataCheck: DataCheckState;
  onCheckAgain: () => void;
  onSkipCheck: () => void;
  indicators: readonly string[];
  saved: readonly SavedWidget[];
  onSave: (widget: WidgetStructure) => void;
  /** Continue was pressed with no widget, or with one that cannot be made. */
  error: boolean;
}) {
  // The widget in the dialog. It stays while the dialog closes, so the dialog does not empty as it fades.
  const [openId, setOpenId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const edit = (id: string) => {
    setOpenId(id);
    setEditing(true);
  };
  const [note, setNote] = useState("");
  const full = widgets.length >= MAX_STRUCTURES;
  const waiting = dataCheck.status === "checking" && !changed;
  const openAt = widgets.findIndex((widget) => widget.id === openId);
  const open = openAt < 0 ? null : widgets[openAt];
  const nameOf = (widget: WidgetStructure) => structureName(widget) || b.untitled;
  const move = (at: number, to: number) => {
    const next = [...widgets];
    [next[at], next[to]] = [next[to], next[at]];
    onChange(next);
    setNote(b.moved(to + 1));
  };
  const add = (title: string, elements: readonly ElementKind[]) => {
    const indicator = (dataCheck.status === "ready" ? indicatorWithData(dataCheck.check.shapes) : null) ?? indicators[0] ?? null;
    const widget: WidgetStructure = { id: crypto.randomUUID(), title, indicator, elements: [...elements] };
    onChange([...widgets, widget]);
    edit(widget.id);
    setNote(b.added(widgets.length + 1));
  };
  const close = () => {
    // A widget left without elements is no widget, so it is not kept.
    if (open && open.elements.length === 0) {
      onChange(widgets.filter((one) => one.id !== open.id));
      setNote(b.emptyNotKept);
    }
    setEditing(false);
  };
  const problem = open ? structureProblem(open) : null;
  return (
    <>
      <DataFound state={dataCheck} onCheckAgain={onCheckAgain} onSkip={onSkipCheck} />
      {error ? (
        <p id="guided-widgets-error" role="alert" className="text-sm font-semibold text-error">
          {waiting ? b.data.wait : widgets.length === 0 ? b.noneError : b.brokenError}
        </p>
      ) : null}
      <section id="guided-widgets" tabIndex={-1} aria-labelledby="guided-widgets-title" aria-describedby={error ? "guided-widgets-error" : undefined} className="min-w-0 outline-none">
        <div className="mb-2 flex min-h-8 flex-wrap items-center justify-between gap-x-3">
          <h2 id="guided-widgets-title" className={GROUP}>
            {waiting ? b.choosing : b.inReport(widgets.length)}
          </h2>
          {changed ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="pointer-coarse:min-h-11"
              onClick={() => {
                onChange(null);
                setNote(b.suggestedBack);
              }}
            >
              {b.useSuggested}
            </Button>
          ) : null}
        </div>
        {waiting ? (
          <div aria-hidden className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((at) => (
              <div key={at} className="h-56 rounded-md border border-line bg-surface-2 motion-safe:animate-pulse" />
            ))}
          </div>
        ) : (
          <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {widgets.map((widget, at) => {
              const name = nameOf(widget);
              const broken = structureProblem(widget);
              return (
                <li key={widget.id} className="flex min-w-0 flex-col rounded-md border border-line bg-card">
                  <div className="flex items-center justify-between gap-2 py-1 ps-3 pe-1">
                    <span className="text-xs font-semibold text-ink-muted">{b.numbered(at + 1)}</span>
                    <span className="flex">
                      <Button type="button" variant="ghost" size="icon-sm" className={ICON} aria-haspopup="dialog" aria-label={b.edit(name, at + 1)} onClick={() => edit(widget.id)}>
                        <Pencil aria-hidden />
                      </Button>
                      <Button type="button" variant="ghost" size="icon-sm" className={ICON} aria-label={b.remove(name, at + 1)} onClick={() => onChange(widgets.filter((one) => one.id !== widget.id))}>
                        <Trash2 aria-hidden />
                      </Button>
                    </span>
                  </div>
                  <div className="grid flex-1 place-items-center bg-tint px-3 py-4">
                    <StructurePreview elements={widget.elements} className="max-w-36" />
                  </div>
                  <div className="flex flex-col gap-0.5 p-3">
                    <p className="text-sm leading-snug font-semibold break-words text-ink-heading">
                      {widget.title.trim() || widget.indicator || indicators[0] || b.untitled}
                    </p>
                    <p className="text-xs leading-5 text-ink-muted">{elementNames(widget.elements)}</p>
                    {widget.title.trim() && widget.indicator ? <p className="text-xs leading-5 break-words text-ink-muted">{widget.indicator}</p> : null}
                    {broken ? <p className="text-xs leading-5 font-semibold text-error">{b.problems[broken]}</p> : null}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>
      <section aria-labelledby="guided-add-widget" className="min-w-0">
        <h2 id="guided-add-widget" className={`mb-2 ${GROUP}`}>
          {full ? b.fullReport(MAX_STRUCTURES) : b.addWidget}
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {STARTER_IDS.map((id) => (
            <li key={id}>
              <StartCard
                title={b.starters[id]}
                text={STARTERS[id].length > 0 ? elementNames(STARTERS[id]) : b.blankText}
                elements={STARTERS[id]}
                disabled={full || waiting}
                onAdd={() => add("", STARTERS[id])}
              />
            </li>
          ))}
          {saved.map((widget) => (
            <li key={widget.id}>
              <StartCard
                title={structureName(widget)}
                text={g.savedWidget}
                elements={widget.elements}
                disabled={full || waiting}
                onAdd={() => add(widget.title, widget.elements)}
              />
            </li>
          ))}
        </ul>
      </section>
      <p role="status" className={note ? "text-sm text-ink-muted" : "sr-only"}>
        {note}
      </p>
      <Dialog open={editing} onOpenChange={(next) => (next ? undefined : close())}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{open ? b.numbered(openAt + 1) : b.untitled}</DialogTitle>
            <DialogDescription>{b.createHint}</DialogDescription>
          </DialogHeader>
          {open ? (
            <>
              <WidgetBuilder
                value={open}
                indicators={indicators}
                onChange={(next) => onChange(widgets.map((one) => (one.id === next.id ? next : one)))}
              />
              <DialogFooter className="sm:justify-between">
                <span className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" disabled={openAt === 0} onClick={() => move(openAt, openAt - 1)}>
                    {b.earlier}
                  </Button>
                  <Button type="button" variant="outline" disabled={openAt === widgets.length - 1} onClick={() => move(openAt, openAt + 1)}>
                    {b.later}
                  </Button>
                </span>
                <span className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={problem !== null}
                    onClick={() => {
                      onSave(open);
                      setNote(b.savedNote(nameOf(open)));
                    }}
                  >
                    {b.saveForReuse}
                  </Button>
                  <Button type="button" onClick={close}>
                    {b.done}
                  </Button>
                </span>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
