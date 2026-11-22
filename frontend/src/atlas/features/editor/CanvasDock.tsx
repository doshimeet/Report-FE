import { useId } from "react";
import { Maximize2, Minimize2, Minus, Play, Plus, Trash2 } from "lucide-react";
import { cn } from "cn";

import { useCanvasControls } from "@/atlas/canvas/reactflow/CanvasControls";
import type { WidgetKind } from "@/atlas/domain/widget";
import type { WidgetDefinition } from "@/atlas/registries/widget-registry";
import { messages } from "@/atlas/platform/messages";

import { usePopover } from "./use-popover";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

const GHOST =
  "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:bg-accent hover:text-ink";

// Presentational (R-27). The floating action dock at the bottom centre of the canvas: Add widget (a
// small menu of the widget kinds), Focus, Clear, the zoom controls and the Generate button, in one
// glassy pill. It must sit inside `CanvasProvider`, since the zoom controls drive the canvas.
// aria-disabled (not disabled) keeps focus on a button that is inactive, and the reason is read out.
export function CanvasDock({
  items,
  onAdd,
  anyPaneOpen,
  onFocus,
  focusLabel,
  canClear,
  onClear,
  clearReasonId,
  run,
  onGenerate,
}: {
  items: readonly WidgetDefinition[];
  onAdd: (kind: WidgetKind) => void;
  /** At least one pane is open, so Focus will collapse them (and otherwise show them again). */
  anyPaneOpen: boolean;
  onFocus: () => void;
  focusLabel: string;
  canClear: boolean;
  onClear: () => void;
  /** The id of the text that says why Clear does nothing (the canvas is empty). */
  clearReasonId: string;
  /** The Generate button, or null while the canvas has no widgets (nothing to generate: absent). */
  run: { label: string; blocked: boolean; describedBy?: string } | null;
  onGenerate: () => void;
}) {
  const [addRef, add] = usePopover();
  const menuId = useId();
  const zoom = useCanvasControls();

  return (
    <div
      role="group"
      aria-label={messages.editorShell.dockLabel}
      className="absolute bottom-4 left-1/2 z-30 max-w-[95%] -translate-x-1/2"
    >
      <div className="flex items-center gap-1 rounded-full border border-border bg-card/85 px-2 py-1.5 shadow-[0_8px_30px_rgb(15,23,42,0.08)] backdrop-blur-md sm:gap-1.5">
        <div ref={addRef} className="relative">
          <button
            type="button"
            data-popover-trigger
            aria-haspopup="menu"
            aria-expanded={add.open}
            aria-controls={menuId}
            onClick={add.toggle}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-primary px-3.5 py-1.5 text-xs font-medium text-primary-foreground shadow-sm transition-all hover:bg-primary-hover active:scale-95",
              FOCUS
            )}
          >
            <Plus aria-hidden className="size-3.5" />
            {messages.editorShell.addWidget}
          </button>
          {add.open ? (
            <ul
              id={menuId}
              role="menu"
              aria-label={messages.editorShell.addWidgetMenu}
              className="absolute bottom-full left-0 z-40 mb-2 w-44 rounded-xl border border-border bg-popover p-1.5 shadow-xl"
            >
              {items.map(({ kind, label, icon: Icon }) => (
                <li key={kind} role="none">
                  <button
                    type="button"
                    role="menuitem"
                    aria-label={messages.palette.addLabel(label)}
                    onClick={() => {
                      onAdd(kind);
                      add.setOpen(false);
                    }}
                    className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-start text-xs font-medium text-ink hover:bg-accent ${FOCUS}`}
                  >
                    <Icon aria-hidden className="size-4 text-ink-muted" />
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <button
          type="button"
          aria-label={focusLabel}
          title={focusLabel}
          onClick={onFocus}
          className={cn(GHOST, FOCUS, !anyPaneOpen && "bg-tint text-ink-heading")}
        >
          {anyPaneOpen ? <Maximize2 aria-hidden className="size-3.5" /> : <Minimize2 aria-hidden className="size-3.5" />}
          <span className="hidden sm:inline">{messages.editorShell.focus}</span>
        </button>

        <button
          type="button"
          data-clear-canvas
          aria-label={messages.clearCanvas.label}
          title={messages.clearCanvas.label}
          aria-disabled={!canClear}
          aria-describedby={canClear ? undefined : clearReasonId}
          onClick={() => {
            if (canClear) onClear();
          }}
          className={cn(
            GHOST,
            "hover:bg-error-bg hover:text-error",
            FOCUS,
            !canClear && "opacity-60"
          )}
        >
          <Trash2 aria-hidden className="size-3.5" />
          <span className="hidden md:inline">{messages.editorShell.clear}</span>
        </button>

        <div aria-hidden className="mx-0.5 hidden h-5 w-px shrink-0 bg-border sm:block" />

        <div
          role="group"
          aria-label={messages.editorShell.zoomLevel(zoom.percent)}
          className="hidden items-center gap-0.5 rounded-full border border-border bg-muted/80 px-1.5 py-0.5 sm:flex"
        >
          <button
            type="button"
            aria-label={messages.editorShell.zoomOut}
            title={messages.editorShell.zoomOut}
            onClick={zoom.zoomOut}
            className={`grid size-6 place-items-center rounded-full text-ink-muted hover:bg-card ${FOCUS}`}
          >
            <Minus aria-hidden className="size-3" />
          </button>
          <span className="w-10 text-center text-[11px] font-medium text-ink">{zoom.percent}%</span>
          <button
            type="button"
            aria-label={messages.editorShell.zoomIn}
            title={messages.editorShell.zoomIn}
            onClick={zoom.zoomIn}
            className={`grid size-6 place-items-center rounded-full text-ink-muted hover:bg-card ${FOCUS}`}
          >
            <Plus aria-hidden className="size-3" />
          </button>
          <button
            type="button"
            aria-label={messages.editorShell.zoomFitLabel}
            title={messages.editorShell.zoomFitLabel}
            onClick={zoom.fit}
            className={`rounded-full px-2 py-0.5 text-[11px] font-medium text-ink-muted hover:bg-card ${FOCUS}`}
          >
            {messages.editorShell.zoomFit}
          </button>
        </div>

        {run ? (
          <>
        <div aria-hidden className="mx-0.5 hidden h-5 w-px shrink-0 bg-border sm:block" />
  
          <button
            type="button"
            aria-disabled={run.blocked}
            aria-describedby={run.describedBy}
            onClick={() => {
              if (!run.blocked) onGenerate();
            }}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-r from-navy to-primary px-3.5 py-1.5 text-xs font-medium text-white shadow-sm transition-all hover:opacity-90 active:scale-95",
              FOCUS,
              run.blocked && "opacity-60"
            )}
          >
            <Play aria-hidden className="size-3.5" />
            {run.label}
          </button>
            </>
        ) : null}
      </div>
    </div>
  );
}
