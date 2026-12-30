import { useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";

import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";

// "Expand" from a widget's actions menu (R-10): a larger, read-only view of the widget on a modal
// dialog. Radix gives the focus trap, Escape and focus return to the menu button (R-21). Edits stay
// on the canvas, so this view has no controls besides Close. PROPOSED look (R-35): the widget card
// style at up to 1100px wide and 80% of the window high.
export function WidgetExpandDialog({
  widget,
  onClose,
  renderBody,
}: {
  widget: WidgetModel | null;
  onClose: () => void;
  renderBody: (widget: WidgetModel) => ReactNode;
}) {
  const title = widget ? widget.title || messages.widget.untitled : "";
  // The dialog opens from a menu item that is gone by the time it closes, so Radix has nothing to
  // return focus to. Send it back to the widget's actions button instead (R-21).
  // Remembered while rendering (the widget is null once closed), as elsewhere in the editor.
  const [lastId, setLastId] = useState<string | null>(widget?.id ?? null);
  if (widget && widget.id !== lastId) setLastId(widget.id);
  return (
    <DialogPrimitive.Root open={widget !== null} onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-scrim motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:fade-in" />
        <DialogPrimitive.Content
          onCloseAutoFocus={(event) => {
            const button = document.querySelector<HTMLElement>(`[data-widget-actions="${lastId}"]`);
            if (button) {
              event.preventDefault();
              button.focus();
            }
          }}
          className="widget-card fixed top-1/2 left-1/2 z-50 flex h-[80dvh] w-[min(1100px,92vw)] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 p-6 motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:fade-in motion-safe:data-[state=open]:zoom-in-95">
          <header className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <DialogPrimitive.Title className="text-xl leading-tight font-extrabold text-ink-heading">
                {title}
              </DialogPrimitive.Title>
              <DialogPrimitive.Description className="mt-1 text-sm text-muted-foreground">
                {widget?.description || messages.widget.actions.expandHint}
              </DialogPrimitive.Description>
            </div>
            <DialogPrimitive.Close
              aria-label={messages.widget.actions.expandClose}
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-button border border-border bg-card hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <X aria-hidden className="size-4" />
            </DialogPrimitive.Close>
          </header>
          <div role="region" aria-label={messages.widget.contentLabel} tabIndex={0} className="min-h-0 flex-1 overflow-auto">
            {widget ? renderBody(widget) : null}
          </div>
          {widget?.citation ? <p className="text-xs text-muted-foreground">{widget.citation}</p> : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
