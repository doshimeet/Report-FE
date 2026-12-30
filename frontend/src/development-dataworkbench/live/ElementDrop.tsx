import { useRef, useState, type DragEvent, type ReactNode } from "react";
import { cn } from "cn";

import { WIDGET_DRAG_MIME } from "@/development-dataworkbench/canvas/types";
import { isFull, sidesOpen, type Placed, type Side } from "@/development-dataworkbench/domain/element-rows";
import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import { ELEMENT_KINDS, MAX_ELEMENTS, type ElementKind } from "@/development-dataworkbench/domain/widget-structure";
import { messages } from "@/development-dataworkbench/platform/messages";
import type { ApiElement, ApiWidget, CombinedContent } from "@/development-dataworkbench/services";

import { addElement, elementsNow, moveElement, removeElement, useLive } from "./backend";
import { elementKindOf, isLiveDesign } from "./designs";
import { useElementFocus } from "./element-focus";

const e = messages.element;
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

/** The widget is on the open draft report and filled, so elements can be added to it. */
function useTakesElements(api: ApiWidget | null): boolean {
  return useLive(
    (state) =>
      api !== null &&
      api.content !== null &&
      (api.state === "draft" || api.state === "hidden") &&
      state.report?.status === "draft" &&
      state.report.pages.some((page) => page.widgets.some((widget) => widget.id === api.id))
  );
}

interface Target {
  at: number;
  side: Side;
  /** The line that shows where it goes, in the zone's own pixels. */
  line: { left: number; top: number; width: number; height: number };
}

/**
 * The widget's body as a place to drop an element from the sidebar (owner request 2026-12-20). A line
 * shows where it goes: above, below, left or right of the element under the pointer, by the nearest edge.
 * A drop here adds to the widget, and is not a new widget on the canvas. Elements carry `data-at`, their
 * place in the widget. The line is decorative: the result is in the widget, and the keyboard way is
 * AddElement (R-21).
 */
export function ElementDrop({ api, items, children }: { api: ApiWidget; items: readonly Placed[]; children: ReactNode }) {
  const zone = useRef<HTMLDivElement>(null);
  const [target, setTarget] = useState<Target | null>(null);
  const [full, setFull] = useState(false);
  const takes = useTakesElements(api);
  if (!takes) return <>{children}</>;

  const aim = (event: DragEvent): Target | null => {
    const box = zone.current;
    if (!box) return null;
    const hit = (event.target as Element).closest<HTMLElement>("[data-at]");
    const cell = hit && box.contains(hit) ? hit : box.querySelector<HTMLElement>(`[data-at="${items.length - 1}"]`);
    if (!cell) return null;
    const at = Number(cell.dataset.at);
    const outer = box.getBoundingClientRect();
    const rect = cell.getBoundingClientRect();
    const x = (event.clientX - rect.left) / Math.max(1, rect.width);
    const y = (event.clientY - rect.top) / Math.max(1, rect.height);
    // Off every element, as on the insight under them: it goes below the last one.
    const near: Record<Side, number> = hit ? { above: y, below: 1 - y, left: x, right: 1 - x } : { above: 1, below: 0, left: 1, right: 1 };
    const side = sidesOpen(items, at).reduce((best, one) => (near[one] < near[best] ? one : best));
    const left = rect.left - outer.left;
    const top = rect.top - outer.top;
    const line =
      side === "above" || side === "below"
        ? { left, width: rect.width, top: (side === "above" ? top : top + rect.height) - 2, height: 4 }
        : { top, height: rect.height, left: (side === "left" ? left : left + rect.width) - 2, width: 4 };
    return { at, side, line };
  };

  return (
    <div
      ref={zone}
      className="relative h-full min-h-0"
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes(WIDGET_DRAG_MIME)) return;
        // The canvas behind does not take it as a new widget.
        event.stopPropagation();
        if (isFull(items)) {
          setFull(true);
          return;
        }
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
        setTarget(aim(event));
      }}
      onDragLeave={(event) => {
        if (zone.current?.contains(event.relatedTarget as Node | null)) return;
        setTarget(null);
        setFull(false);
      }}
      onDrop={(event) => {
        if (!event.dataTransfer.types.includes(WIDGET_DRAG_MIME)) return;
        event.preventDefault();
        event.stopPropagation();
        const kind = event.dataTransfer.getData(WIDGET_DRAG_MIME);
        const where = target ?? aim(event);
        setTarget(null);
        setFull(false);
        if (where && isLiveDesign(kind)) void addElement(api.id, kind, where.at, where.side);
      }}
    >
      {children}
      {target ? (
        <span aria-hidden className="pointer-events-none absolute z-10 rounded-full bg-chosen" style={target.line} />
      ) : null}
      {full ? (
        <span className="pointer-events-none absolute inset-x-2 top-2 z-10 rounded-md bg-card/95 px-3 py-2 text-sm font-semibold text-ink shadow">
          {e.full(MAX_ELEMENTS)}
        </span>
      ) : null}
    </div>
  );
}

/** The elements a widget is made of, by name, with what moves and removes them: the rows Properties lists
 *  in place of Content (owner request 2026-12-20). Null for a widget that is not from the API. */
export interface ElementRows {
  names: string[];
  /** They can be moved and removed now. */
  editable: boolean;
  onMove: (at: number, direction: "up" | "down") => void;
  onRemove: (at: number) => void;
  onPick: (at: number) => void;
}

export function useElementRows(widget: WidgetModel | null): ElementRows | null {
  const api = widget && "api" in widget.content ? widget.content.api : null;
  const takes = useTakesElements(api);
  const pick = useElementFocus((state) => state.pick);
  if (!api) return null;
  const parts: { type: ApiElement["type"]; content: unknown }[] =
    api.type === "combined" ? ((api.content as CombinedContent | null)?.elements ?? []) : [{ type: api.type, content: api.content }];
  const names = parts.map(({ type, content }) => {
    const shape = (content ?? {}) as { chart_type?: string; figures?: "one" | "all" };
    return messages.kinds[elementKindOf({ type, chart_type: shape.chart_type, figures: shape.figures } as ApiElement)].label;
  });
  return {
    names,
    editable: takes,
    onMove: (at, direction) => void moveElement(api.id, at, direction),
    onRemove: (at) => void removeElement(api.id, at),
    // A widget of one element is that element: its properties are the widget's own.
    onPick: (at) => (api.type === "combined" ? pick(api.id, at) : undefined),
  };
}

/** The keyboard way to add an element: it goes under the others (R-21). */
export function AddElement({ widget }: { widget: WidgetModel }) {
  const api = "api" in widget.content ? widget.content.api : null;
  const takes = useTakesElements(api);
  const busy = useLive((state) => state.busy);
  if (!api || !takes) return null;
  const now = elementsNow(api);
  const full = isFull(now);
  const id = `add-element-${api.id}`;
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {e.add}
      </label>
      <select
        id={id}
        value=""
        disabled={full || busy}
        aria-describedby={`${id}-hint`}
        onChange={(event) => {
          const kind = event.target.value as ElementKind;
          if (ELEMENT_KINDS.includes(kind)) void addElement(api.id, kind, now.length - 1, "below");
        }}
        className={cn("h-9 w-full rounded-button border border-input bg-background px-2 text-sm text-ink disabled:opacity-50 pointer-coarse:h-11", FOCUS)}
      >
        <option value="">{e.addChoose}</option>
        {ELEMENT_KINDS.map((kind) => (
          <option key={kind} value={kind}>
            {messages.kinds[kind].label}
          </option>
        ))}
      </select>
      <p id={`${id}-hint`} className="text-xs text-ink-muted">
        {full ? e.full(MAX_ELEMENTS) : e.addHint}
      </p>
    </div>
  );
}
