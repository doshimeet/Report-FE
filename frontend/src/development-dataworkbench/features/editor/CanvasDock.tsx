import { useEffect, useId, useRef, type ReactNode } from "react";
import { Blocks, ChevronUp, Eye, LayoutGrid, ListTree, LoaderCircle, Maximize2, Minimize2, Minus, Plus, Trash2 } from "lucide-react";
import { cn } from "cn";

import { useCanvasControls } from "@/development-dataworkbench/canvas/reactflow/CanvasControls";
import type { WidgetKind } from "@/development-dataworkbench/domain/widget";
import type { WidgetDefinition } from "@/development-dataworkbench/registries/widget-registry";
import type { SavedWidget } from "@/development-dataworkbench/state/saved-widgets-store";
import { structureName } from "@/development-dataworkbench/features/widget-builder/names";
import { messages } from "@/development-dataworkbench/platform/messages";

import { usePopover } from "./use-popover";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

const GHOST =
  "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-button px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:bg-accent hover:text-ink";

// Presentational (R-27). The floating action dock at the bottom centre of the canvas: Add widget (a
// small menu of the elements and the widgets), Freeform (on: place widgets anywhere; off: they flow onto report
// pages that adjust on their own), Focus, Clear, the zoom controls and the Generate button, in one
// glassy pill. It must sit inside `CanvasProvider`, since the zoom controls drive the canvas.
// aria-disabled (not disabled) keeps focus on a button that is inactive, and the reason is read out.
export function CanvasDock({
  elements,
  onAdd,
  saved,
  onAddSaved,
  addLocked = false,
  sections,
  freeform,
  onFreeform,
  anyPaneOpen,
  onFocus,
  focusLabel,
  onPreview,
  canClear,
  onClear,
  clearReasonId,
  run,
  onGenerate,
  drawer,
}: {
  elements: readonly WidgetDefinition[];
  onAdd: (kind: WidgetKind) => void;
  /** The widgets the person built and saved. */
  saved: readonly SavedWidget[];
  onAddSaved: (widget: SavedWidget) => void;
  /** A report is being made, so nothing can be added yet. */
  addLocked?: boolean;
  /** Opens the sections of the report. Absent without the API. `locked`: why they cannot be changed now.
   *  `older`: the widgets have changed since they were written. */
  sections?: { onOpen: () => void; locked: string | null; older: boolean };
  /** Freeform canvas is on (otherwise the widgets are on report pages). */
  freeform: boolean;
  onFreeform: () => void;
  /** At least one pane is open, so Focus will collapse them (and otherwise show them again). */
  anyPaneOpen: boolean;
  onFocus: () => void;
  focusLabel: string;
  /** Shows the report as it is downloaded. */
  onPreview: () => void;
  canClear: boolean;
  onClear: () => void;
  /** The id of the text that says why Clear does nothing (the canvas is empty). */
  clearReasonId: string;
  /** The Generate button, or null while the canvas has no widgets (nothing to generate: absent). It
   *  opens and closes the Generate drawer above it. `status` shows as a dot (or a spinning ring while
   *  it runs): idle none, failed red, stale amber, ready green. */
  run: {
    label: string;
    blocked: boolean;
    running: boolean;
    status: "idle" | "running" | "failed" | "stale" | "ready";
    describedBy?: string;
  } | null;
  /** Press on the Generate button. */
  onGenerate: () => void;
  /** The Generate drawer, drawn just above the button while `open`. `onClose` closes it: a press
   *  anywhere outside it and its button, or Escape (owner request 2026-12-14). */
  drawer: { id: string; open: boolean; content: ReactNode; onClose: () => void };
}) {
  const [addRef, add] = usePopover();
  const menuId = useId();
  const zoom = useCanvasControls();
  const lockedId = useId();
  const sectionsLockedId = useId();
  const previewEmptyId = useId();
  const generateRef = useRef<HTMLButtonElement>(null);
  const { open: drawerOpen, id: drawerId, onClose: closeDrawer } = drawer;

  // The Generate drawer drops down as soon as anything else is pressed: another dock button, the
  // canvas, a widget or the side panels. A press inside the drawer or on Generate itself leaves it to them.
  useEffect(() => {
    if (!drawerOpen) return;
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (document.getElementById(drawerId)?.contains(target)) return;
      if (generateRef.current?.contains(target)) return;
      closeDrawer();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      closeDrawer();
      generateRef.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [drawerOpen, drawerId, closeDrawer]);

  const groups = [
    { id: "elements" as const, entries: elements.map(({ type: kind, label, icon }) => ({ key: kind as string, label, Icon: icon, add: () => onAdd(kind) })) },
    { id: "widgets" as const, entries: saved.map((one) => ({ key: one.id, label: structureName(one), Icon: Blocks, add: () => onAddSaved(one) })) },
  ].filter(({ entries }) => entries.length > 0);

  return (
    <div
      role="group"
      data-enter="up"
      aria-label={messages.editorShell.dockLabel}
      // Beside the open properties the canvas is narrow, and the labels go before a button would.
      className="absolute bottom-5 left-1/2 z-30 w-max max-w-[95%] -translate-x-1/2"
    >
      {/* The Generate drawer opens just above the dock, anchored to its right edge. */}
      {run && drawer.open ? drawer.content : null}
      <div className="flex flex-wrap items-center justify-center gap-1 rounded-md border border-border bg-card/85 px-2 py-1.5 shadow-[0_8px_30px_rgb(15,23,42,0.08)] backdrop-blur-md sm:gap-1.5">
        <div ref={addRef} className="relative">
          <button
            type="button"
            data-popover-trigger
            aria-haspopup="menu"
            aria-expanded={add.open}
            aria-controls={menuId}
            aria-disabled={addLocked}
            aria-describedby={addLocked ? lockedId : undefined}
            title={addLocked ? messages.editorShell.addWidgetLocked : undefined}
            onClick={addLocked ? undefined : add.toggle}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-button bg-primary px-3.5 py-1.5 text-xs font-medium text-primary-foreground shadow-sm transition-all",
              addLocked ? "cursor-not-allowed opacity-50" : "hover:bg-primary-hover active:scale-95",
              FOCUS
            )}
          >
            <Plus aria-hidden className="size-3.5" />
            {messages.editorShell.addWidget}
          </button>
          {addLocked ? (
            <span id={lockedId} className="sr-only">
              {messages.editorShell.addWidgetLocked}
            </span>
          ) : null}
          {add.open && !addLocked ? (
            <ul
              id={menuId}
              role="menu"
              aria-label={messages.editorShell.addWidgetMenu}
              className="absolute bottom-full left-0 z-40 mb-2 max-h-[70vh] w-56 overflow-y-auto rounded-2xl border border-border bg-popover p-1.5 shadow-xl"
            >
              {groups.map(({ id: group, entries }) => (
                <li key={group} role="none" className="not-first:mt-1 not-first:border-t not-first:border-border not-first:pt-1">
                  <p aria-hidden className="px-3 pt-1.5 pb-1 text-[11px] font-bold tracking-[0.12em] text-primary uppercase">
                    {messages.chat[group]}
                  </p>
                  <ul role="group" aria-label={messages.chat[group]}>
                    {entries.map(({ key, label, Icon, add: addOne }) => (
                      <li key={key} role="none">
                        <button
                          type="button"
                          role="menuitem"
                          aria-label={messages.palette.addLabel(label)}
                          onClick={() => {
                            addOne();
                            add.setOpen(false);
                          }}
                          className={`flex w-full items-center gap-2 rounded-button px-3 py-1.5 text-start text-xs font-semibold text-ink hover:bg-accent ${FOCUS}`}
                        >
                          <Icon aria-hidden className="size-4 shrink-0 text-ink-muted" />
                          <span className="min-w-0 break-words">{label}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        {sections ? (
          <button
            type="button"
            aria-haspopup="dialog"
            aria-disabled={sections.locked !== null}
            aria-label={sections.older ? messages.reportSections.dockOlder : messages.reportSections.dockLabel}
            aria-describedby={sections.locked ? sectionsLockedId : undefined}
            title={sections.locked ?? (sections.older ? messages.reportSections.dockOlder : messages.reportSections.dockLabel)}
            onClick={sections.locked ? undefined : sections.onOpen}
            className={cn(GHOST, FOCUS, sections.locked && "cursor-not-allowed opacity-60")}
          >
            <span className="relative">
              <ListTree aria-hidden className="size-3.5" />
              {/* The label says it too, so it is not colour alone (R-20). */}
              {sections.older && !sections.locked ? <span aria-hidden className="absolute -end-1 -top-1 size-2 rounded-full border border-card bg-amber-500" /> : null}
            </span>
            <span className="hidden @min-[52rem]/canvas:inline">{messages.reportSections.dock}</span>
            {sections.locked ? (
              <span id={sectionsLockedId} className="sr-only">
                {sections.locked}
              </span>
            ) : null}
          </button>
        ) : null}

        <button
          type="button"
          aria-pressed={freeform}
          aria-label={messages.editorShell.freeformLabel}
          title={messages.editorShell.freeformLabel}
          onClick={onFreeform}
          className={cn(GHOST, FOCUS, freeform && "bg-tint text-ink-heading ring-1 ring-primary/40")}
        >
          <LayoutGrid aria-hidden className="size-3.5" />
          <span className="hidden @min-[52rem]/canvas:inline">{messages.editorShell.freeform}</span>
        </button>

        <button
          type="button"
          aria-label={focusLabel}
          title={focusLabel}
          onClick={onFocus}
          className={cn(GHOST, FOCUS, !anyPaneOpen && "bg-tint text-ink-heading")}
        >
          {anyPaneOpen ? <Maximize2 aria-hidden className="size-3.5" /> : <Minimize2 aria-hidden className="size-3.5" />}
          <span className="hidden @min-[52rem]/canvas:inline">{messages.editorShell.focus}</span>
        </button>

        <button
          type="button"
          data-open-preview
          aria-label={messages.preview.openLabel}
          title={canClear ? messages.preview.openLabel : messages.preview.empty}
          aria-disabled={!canClear}
          aria-describedby={canClear ? undefined : previewEmptyId}
          onClick={canClear ? onPreview : undefined}
          className={cn(GHOST, FOCUS, !canClear && "opacity-60")}
        >
          <Eye aria-hidden className="size-3.5" />
          <span className="hidden @min-[52rem]/canvas:inline">{messages.preview.open}</span>
          {canClear ? null : (
            <span id={previewEmptyId} className="sr-only">
              {messages.preview.empty}
            </span>
          )}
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
          <span className="hidden @min-[52rem]/canvas:inline">{messages.editorShell.clear}</span>
        </button>

        <div aria-hidden className="mx-0.5 hidden h-5 w-px shrink-0 bg-border sm:block" />

        <div
          role="group"
          aria-label={messages.editorShell.zoomLevel(zoom.percent)}
          className="hidden items-center gap-0.5 rounded-sm border border-border bg-muted/80 px-1.5 py-0.5 sm:flex"
        >
          <button
            type="button"
            aria-label={messages.editorShell.zoomOut}
            title={messages.editorShell.zoomOut}
            onClick={zoom.zoomOut}
            className={`grid size-6 place-items-center rounded-button text-ink-muted hover:bg-card ${FOCUS}`}
          >
            <Minus aria-hidden className="size-3" />
          </button>
          <span className="w-10 text-center text-[11px] font-medium text-ink">{zoom.percent}%</span>
          <button
            type="button"
            aria-label={messages.editorShell.zoomIn}
            title={messages.editorShell.zoomIn}
            onClick={zoom.zoomIn}
            className={`grid size-6 place-items-center rounded-button text-ink-muted hover:bg-card ${FOCUS}`}
          >
            <Plus aria-hidden className="size-3" />
          </button>
          <button
            type="button"
            aria-label={messages.editorShell.zoomFitLabel}
            title={messages.editorShell.zoomFitLabel}
            onClick={zoom.fit}
            className={`rounded-button px-2 py-0.5 text-[11px] font-medium text-ink-muted hover:bg-card ${FOCUS}`}
          >
            {messages.editorShell.zoomFit}
          </button>
        </div>

        {run ? (
          <>
            <div aria-hidden className="mx-0.5 hidden h-5 w-px shrink-0 bg-border sm:block" />

            <button
              ref={generateRef}
              type="button"
              aria-expanded={drawer.open}
              aria-controls={drawer.id}
              aria-busy={run.running}
              aria-describedby={run.describedBy}
              onClick={onGenerate}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-button bg-gradient-to-r from-navy to-primary dark:from-chosen dark:to-chosen px-3.5 py-1.5 text-xs font-medium text-white shadow-sm ring-2 ring-primary/30 transition-all hover:opacity-90 active:scale-95",
                FOCUS,
                run.blocked && "opacity-80"
              )}
            >
              {/* A small spinning ring while the report is being generated (it stops under reduced
                  motion, and the label changes too, so the state is not the animation alone, R-20).
                  Otherwise a dot says how the last run ended. */}
              {run.running ? (
                <LoaderCircle aria-hidden className="size-3.5 motion-safe:animate-spin" />
              ) : run.status !== "idle" ? (
                <span
                  aria-hidden
                  className={cn(
                    "size-1.5 rounded-full",
                    run.status === "failed" && "bg-error",
                    run.status === "stale" && "bg-amber-400 motion-safe:animate-pulse",
                    run.status === "ready" && "bg-emerald-400"
                  )}
                />
              ) : null}
              {run.label}
              <ChevronUp
                aria-hidden
                className={cn(
                  "size-3.5 text-white/70 transition-transform duration-200",
                  drawer.open && "rotate-180"
                )}
              />
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}
