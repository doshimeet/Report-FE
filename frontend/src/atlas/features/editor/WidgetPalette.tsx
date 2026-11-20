import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { DragEvent } from "react";

import { WIDGET_DRAG_MIME } from "@/atlas/canvas/types";
import type { WidgetKind } from "@/atlas/domain/widget";
import type { WidgetDefinition } from "@/atlas/registries/widget-registry";
import { messages } from "@/atlas/platform/messages";
import { Button } from "@/components/ui/button";

import { PaneSection } from "./PaneSection";

// Presentational (R-27). The pane around it (EditorScreen) is the landmark. Each item can be dragged onto the canvas, or added with its button so
// nothing depends on dragging (R-21).
export function WidgetPalette({
  items,
  onAdd,
  open,
  onToggle,
}: {
  items: readonly WidgetDefinition[];
  onAdd: (kind: WidgetKind) => void;
  open: boolean;
  onToggle: () => void;
}) {
  function handleDragStart(event: DragEvent, kind: WidgetKind) {
    event.dataTransfer.setData(WIDGET_DRAG_MIME, kind);
    event.dataTransfer.effectAllowed = "copy";
  }

  return (
    <>
      {/* The back link stays at the top, outside any disclosure. */}
      <div className="shrink-0 p-4 pb-2">
        <Button asChild variant="ghost" size="sm" className="-ms-2 self-start">
          <Link href="/">
            <ArrowLeft aria-hidden className="rtl:rotate-180" />
            {messages.palette.backHome}
          </Link>
        </Button>
      </div>
      <PaneSection title={messages.palette.title} open={open} onToggle={onToggle}>
        <p className="text-xs text-muted-foreground">{messages.palette.hint}</p>
        <ul className="grid grid-cols-1 gap-2">
          {items.map(({ kind, label, icon: Icon }) => (
            <li
              key={kind}
              draggable
              onDragStart={(event) => handleDragStart(event, kind)}
              className="flex min-w-0 cursor-grab items-center gap-3 rounded-lg border border-border bg-background p-2 active:cursor-grabbing"
            >
              <Icon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 text-sm font-medium">{label}</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={messages.palette.addLabel(label)}
                onClick={() => onAdd(kind)}
              >
                {messages.palette.add}
              </Button>
            </li>
          ))}
        </ul>
      </PaneSection>
    </>
  );
}
