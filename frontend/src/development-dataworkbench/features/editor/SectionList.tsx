import { ArrowDown, ArrowUp, RotateCcw, Trash2 } from "lucide-react";
import { cn } from "cn";

import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import {
  SECTION_IDS,
  canRemoveSection,
  isSectionRemoved,
  visibleSections,
  type SectionId,
} from "@/development-dataworkbench/domain/widget-sections";
import { messages } from "@/development-dataworkbench/platform/messages";

/** The elements a widget is made of, listed in place of Content. */
export interface ElementRowsView {
  names: string[];
  editable: boolean;
  onMove: (at: number, direction: "up" | "down") => void;
  onRemove: (at: number) => void;
  /** Opens the element's own properties. */
  onPick: (at: number) => void;
}

const t = messages.sections;
const e = messages.element;

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

const ICON_BUTTON =
  "grid size-7 shrink-0 place-items-center rounded-button text-ink-muted hover:bg-accent hover:text-ink aria-disabled:pointer-events-none aria-disabled:opacity-40";

export interface SectionHandlers {
  selected: SectionId | null;
  onSelect: (section: SectionId) => void;
  onMove: (
    widgetId: string,
    section: SectionId,
    direction: "up" | "down",
  ) => void;
  onRemove: (widgetId: string, section: SectionId) => void;
  onRestore: (widgetId: string, section: SectionId) => void;
}

// Presentational (R-27). The selected widget's sections in Properties (owner request 2026-12-11):
// their order, with move arrows and delete, and the removed ones to restore. Picking a row selects
// that section for the format bar over the canvas. The picked row says so with aria-current and a
// bold name, not colour alone (R-20). The arrows use aria-disabled at the ends, so focus stays put.
export function SectionList({
  widget,
  handlers,
  elements,
}: {
  widget: WidgetModel;
  handlers: SectionHandlers;
  /** Its elements, one row each in place of Content (owner request 2026-12-20): Title, Text, Bar chart, Source. */
  elements?: ElementRowsView | null;
}) {
  const title = widget.title || messages.widget.untitled;
  const visible = visibleSections(widget.sections);
  const removed = SECTION_IDS.filter((id) =>
    isSectionRemoved(widget.sections, id),
  );

  return (
    <section aria-labelledby={`${widget.id}-sections`} className="grid gap-2">
      <div>
        <h3 id={`${widget.id}-sections`} className="text-sm font-semibold">
          {t.heading}
        </h3>
        <p className="mt-0.5 text-xs text-muted-foreground">{t.hint}</p>
      </div>
      <ol aria-label={t.listLabel(title)} className="grid gap-1">
        {visible.flatMap((id, index) => {
          if (id === "content" && elements && elements.names.length > 0)
            return elements.names.map((name, at) => {
              const first = at === 0;
              const last = at === elements.names.length - 1;
              const label = e.rowName(name, at + 1);
              return (
                <li key={`element-${at}`} className="flex items-center gap-1 rounded-xl border border-line bg-card py-1 ps-1 pe-1">
                  <span aria-hidden className="w-5 text-center text-xs font-semibold text-ink-muted tabular-nums">
                    {index + 1 + at}
                  </span>
                  <button
                    type="button"
                    aria-label={e.pick(label)}
                    onClick={() => elements.onPick(at)}
                    className={cn("min-w-0 flex-1 truncate rounded-button px-2 py-1 text-start text-sm text-ink hover:bg-accent", FOCUS)}
                  >
                    {name}
                  </button>
                  {elements.editable ? (
                    <>
                      <button
                        type="button"
                        aria-label={t.moveUp(label)}
                        title={t.moveUp(label)}
                        aria-disabled={first}
                        onClick={() => !first && elements.onMove(at, "up")}
                        className={cn(ICON_BUTTON, FOCUS)}
                      >
                        <ArrowUp aria-hidden className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={t.moveDown(label)}
                        title={t.moveDown(label)}
                        aria-disabled={last}
                        onClick={() => !last && elements.onMove(at, "down")}
                        className={cn(ICON_BUTTON, FOCUS)}
                      >
                        <ArrowDown aria-hidden className="size-3.5" />
                      </button>
                      {elements.names.length > 1 ? (
                        <button
                          type="button"
                          aria-label={t.remove(label)}
                          title={t.remove(label)}
                          onClick={() => elements.onRemove(at)}
                          className={cn(ICON_BUTTON, "hover:text-destructive", FOCUS)}
                        >
                          <Trash2 aria-hidden className="size-3.5" />
                        </button>
                      ) : (
                        <span aria-hidden className="size-7 shrink-0" />
                      )}
                    </>
                  ) : null}
                </li>
              );
            });
          const before = elements && visible.indexOf("content") < index ? elements.names.length - 1 : 0;
          const name = t.names[id];
          const active = handlers.selected === id;
          const atStart = index === 0;
          const atEnd = index === visible.length - 1;
          return (
            <li
              key={id}
              className={cn(
                "flex items-center gap-1 rounded-xl border border-line bg-card py-1 ps-1 pe-1",
                active && "border-primary bg-tint",
              )}
            >
              <span
                aria-hidden
                className="w-5 text-center text-xs font-semibold text-ink-muted tabular-nums"
              >
                {index + 1 + Math.max(0, before)}
              </span>
              <button
                type="button"
                aria-label={t.select(name)}
                aria-current={active ? "true" : undefined}
                onClick={() => handlers.onSelect(id)}
                className={cn(
                  "min-w-0 flex-1 truncate rounded-button px-2 py-1 text-start text-sm text-ink hover:bg-accent",
                  active && "font-bold",
                  FOCUS,
                )}
              >
                {name}
              </button>
              <button
                type="button"
                aria-label={t.moveUp(name)}
                title={t.moveUp(name)}
                aria-disabled={atStart}
                onClick={() => !atStart && handlers.onMove(widget.id, id, "up")}
                className={cn(ICON_BUTTON, FOCUS)}
              >
                <ArrowUp aria-hidden className="size-3.5" />
              </button>
              <button
                type="button"
                aria-label={t.moveDown(name)}
                title={t.moveDown(name)}
                aria-disabled={atEnd}
                onClick={() => !atEnd && handlers.onMove(widget.id, id, "down")}
                className={cn(ICON_BUTTON, FOCUS)}
              >
                <ArrowDown aria-hidden className="size-3.5" />
              </button>
              {canRemoveSection(id) ? (
                <button
                  type="button"
                  aria-label={t.remove(name)}
                  title={t.remove(name)}
                  onClick={() => handlers.onRemove(widget.id, id)}
                  className={cn(ICON_BUTTON, "hover:text-destructive", FOCUS)}
                >
                  <Trash2 aria-hidden className="size-3.5" />
                </button>
              ) : (
                <span aria-hidden className="size-7 shrink-0" />
              )}
            </li>
          );
        })}
      </ol>
      {removed.length > 0 ? (
        <div className="grid gap-1">
          <p className="text-xs font-semibold text-ink-muted">
            {t.removedHeading}
          </p>
          <ul className="flex flex-wrap gap-1.5">
            {removed.map((id) => (
              <li key={id}>
                <button
                  type="button"
                  aria-label={t.restore(t.names[id])}
                  onClick={() => handlers.onRestore(widget.id, id)}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-button border border-dashed border-line px-2.5 py-1 text-xs text-ink hover:bg-accent",
                    FOCUS,
                  )}
                >
                  <RotateCcw aria-hidden className="size-3" />
                  {t.names[id]}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
