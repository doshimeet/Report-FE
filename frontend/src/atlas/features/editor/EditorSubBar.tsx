import { MessageSquare, PanelRight, RectangleHorizontal, RectangleVertical } from "lucide-react";

import {
  LAYOUT_MODES,
  PAGE_ORIENTATIONS,
  isLayoutMode,
  isPageOrientation,
  type LayoutMode,
  type PageOrientation,
} from "@/atlas/domain/layout";
import { messages } from "@/atlas/platform/messages";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

import { PDF_HINT_ID } from "./EditorHeader";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

// Presentational (R-27). Tier 2: a slim 38px bar under the header. On the left the chat toggle (and
// the layout mode select below 1024px), in the centre the live count of pages and widgets, on the
// right the PDF hint and the report panel toggle. The polite live region announces a mode change
// once (R-19).
export function EditorSubBar({
  sidebarOpen,
  onToggleSidebar,
  sidebarId,
  panelOpen,
  onTogglePanel,
  panelId,
  mode,
  onModeChange,
  status,
  announcement,
  canExport,
  orientation,
  onOrientationChange,
}: {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  /** The id of the chat sidebar the toggle controls. */
  sidebarId: string;
  panelOpen: boolean;
  onTogglePanel: () => void;
  /** The id of the report panel (Outline, Add, Properties) on the right. */
  panelId: string;
  mode: LayoutMode;
  onModeChange: (mode: LayoutMode) => void;
  /** "3 pages, 10 widgets" (or just the widget count in freeform). */
  status: string;
  announcement: string;
  canExport: boolean;
  /** How the pages are turned. The control shows only in the report modes (freeform has no pages). */
  orientation: PageOrientation;
  onOrientationChange: (orientation: PageOrientation) => void;
}) {
  return (
    <div
      role="group"
      aria-label={messages.layout.toolbarLabel}
      className="z-20 flex h-[38px] shrink-0 items-center justify-between gap-3 border-b border-border bg-page px-3 text-xs sm:px-5"
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-expanded={sidebarOpen}
          aria-controls={sidebarId}
          aria-label={messages.editorShell.sidebarLabel}
          onClick={onToggleSidebar}
          className={`flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold hover:bg-accent ${FOCUS} ${
            sidebarOpen ? "text-ink-muted hover:text-ink" : "bg-tint text-ink-heading"
          }`}
        >
          <MessageSquare aria-hidden className="size-3.5" />
          <span>{messages.editorShell.sidebar}</span>
        </button>
        <select
          aria-label={messages.editorShell.modeSelect}
          value={mode}
          onChange={(event) => {
            if (isLayoutMode(event.target.value)) onModeChange(event.target.value);
          }}
          className={`rounded-full border border-border bg-card px-2.5 py-0.5 text-xs font-medium text-ink lg:hidden ${FOCUS}`}
        >
          {LAYOUT_MODES.map((item) => (
            <option key={item} value={item}>
              {messages.layout.modes[item]}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-0.5 text-[11px] font-medium text-ink-muted shadow-2xs">
          <span aria-hidden className="size-1.5 rounded-full bg-primary" />
          {status}
        </span>
        {mode !== "freeform" ? (
          <ToggleGroup
            type="single"
            spacing={0}
            value={orientation}
            aria-label={messages.editorShell.orientationLabel}
            // An empty value (clicking the active item) must not deselect: ignore it.
            onValueChange={(value) => {
              if (isPageOrientation(value)) onOrientationChange(value);
            }}
            className="items-center rounded-full bg-card p-0.5 shadow-2xs"
          >
            {PAGE_ORIENTATIONS.map((item) => {
              const Icon = item === "landscape" ? RectangleHorizontal : RectangleVertical;
              return (
                <ToggleGroupItem
                  key={item}
                  value={item}
                  aria-label={messages.editorShell.orientations[item]}
                  title={messages.editorShell.orientations[item]}
                  className={`h-6 gap-1 rounded-full px-2 text-[11px] font-medium text-ink-muted hover:bg-transparent hover:text-ink data-[state=on]:bg-navy data-[state=on]:font-bold data-[state=on]:text-white data-[state=on]:shadow-sm ${FOCUS}`}
                >
                  <Icon aria-hidden className="size-3.5" />
                  <span className="hidden sm:inline">{messages.editorShell.orientations[item]}</span>
                </ToggleGroupItem>
              );
            })}
          </ToggleGroup>
        ) : null}
      </div>

      <div className="flex items-center gap-3">
        <span id={PDF_HINT_ID} className="hidden text-[11px] text-ink-muted xl:inline">
          {canExport ? messages.print.hint : messages.print.needsFinal}
        </span>
        <button
          type="button"
          aria-expanded={panelOpen}
          aria-controls={panelId}
          aria-label={messages.editorShell.panelLabel}
          onClick={onTogglePanel}
          className={`flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold hover:bg-accent ${FOCUS} ${
            panelOpen ? "text-ink-muted hover:text-ink" : "bg-tint text-ink-heading"
          }`}
        >
          <span>{messages.editorShell.panel}</span>
          <PanelRight aria-hidden className="size-3.5" />
        </button>
      </div>

      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
    </div>
  );
}
