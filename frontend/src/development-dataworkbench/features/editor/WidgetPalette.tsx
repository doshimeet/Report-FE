import type { DragEvent } from "react";

import { WIDGET_DRAG_MIME } from "@/development-dataworkbench/canvas/types";
import type { WidgetKind } from "@/development-dataworkbench/domain/widget";
import type { WidgetDefinition } from "@/development-dataworkbench/registries/widget-registry";
import { messages } from "@/development-dataworkbench/platform/messages";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

// Presentational (R-27). The elements as a grid of cards in the left sidebar. Each card can be dragged
// onto the canvas, or pressed to add the widget, so nothing depends on dragging (R-21). The widget
// icons are the registry's own (R-29).
export function WidgetPalette({
  title,
  items,
  onAdd,
  locked = false,
}: {
  title: string;
  items: readonly WidgetDefinition[];
  onAdd: (kind: WidgetKind) => void;
  /** A report is being made, so nothing can be added yet. */
  locked?: boolean;
}) {
  function handleDragStart(event: DragEvent, kind: WidgetKind) {
    event.dataTransfer.setData(WIDGET_DRAG_MIME, kind);
    event.dataTransfer.effectAllowed = "copy";
  }

  return (
    <div className="p-3">
      <p className="mb-2 px-1 text-[11px] font-bold tracking-[0.12em] text-primary uppercase">
        {title}
      </p>
      <p className="mb-2 px-1 text-xs text-ink-muted">
        {locked ? messages.editorShell.addWidgetLocked : messages.palette.hint}
      </p>
      <ul aria-label={title} className="grid grid-cols-2 gap-2">
        {items.map(({ type: kind, label, icon: Icon }) => (
          <li
            key={kind}
            draggable={!locked}
            onDragStart={(event) => handleDragStart(event, kind)}
            className="min-w-0"
          >
            <button
              type="button"
              aria-label={messages.palette.addLabel(label)}
              aria-disabled={locked}
              onClick={locked ? undefined : () => onAdd(kind)}
              className={`group flex w-full flex-col items-center gap-1.5 rounded-sm border border-border bg-card p-3 text-center transition-all ${
                locked
                  ? "cursor-not-allowed opacity-50"
                  : "cursor-grab hover:border-primary hover:bg-tint-hover active:cursor-grabbing"
              } ${FOCUS}`}
            >
              <span className="grid size-9 place-items-center rounded-[10px] bg-tint text-primary group-hover:bg-primary group-hover:text-primary-foreground">
                <Icon aria-hidden className="size-4" />
              </span>
              <span className="text-xs font-semibold text-ink">{label}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
