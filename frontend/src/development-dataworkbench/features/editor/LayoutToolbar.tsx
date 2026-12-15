import {
  Check,
  ChevronDown,
  Download,
  FileText,
  Files,
  LayoutGrid,
  type LucideIcon,
} from "lucide-react";

import { LAYOUT_MODES, isLayoutMode, type LayoutMode } from "@/development-dataworkbench/domain/layout";
import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

const MODE_ICONS: Record<LayoutMode, LucideIcon> = {
  freeform: LayoutGrid,
  single: FileText,
  multi: Files,
};

// Visible focus (R-21). shadcn's own ring is a 50% tint, so add a solid outline. The `outline-none`
// in the shadcn base also clears the width, so the solid style is restated.
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

const CONTROLS_ID = "layout-toolbar-controls";
const HINT_ID = "layout-toolbar-pdf-hint";

// Presentational (R-27). A slim bar above the canvas: the layout mode toggle, a status line for the
// report modes, and the PDF button. The live region announces a mode change once (R-19).
export function LayoutToolbar({
  mode,
  status,
  announcement,
  onModeChange,
  onDownload,
  canExport,
  open,
  onToggle,
}: {
  mode: LayoutMode;
  /** "3 pages, 7 widgets" in the report modes, empty in freeform. */
  status: string;
  /** Text for the polite live region. Empty until the first change. */
  announcement: string;
  onModeChange: (mode: LayoutMode) => void;
  onDownload: () => void;
  /** The PDF can be exported only from a current finalised version. */
  canExport: boolean;
  /** The layout controls can be collapsed to a single line (the toggle stays). */
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <div
      role="group"
      aria-label={messages.layout.toolbarLabel}
      className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border bg-card px-4 py-1"
    >
      {/* One toggle that never unmounts, so focus stays on it. The controls are `hidden` and
          `inert` while collapsed, so they leave the tab order and the accessibility tree. */}
      <button
        type="button"
        aria-expanded={open}
        aria-controls={CONTROLS_ID}
        aria-label={open ? messages.panes.layoutCollapse : messages.panes.layoutExpand}
        onClick={onToggle}
        className={`inline-flex min-h-9 items-center gap-2 rounded-sm px-2 text-sm hover:bg-accent ${FOCUS}`}
      >
        <ChevronDown
          aria-hidden
          className={`size-4 text-muted-foreground motion-safe:transition-transform ${open ? "" : "-rotate-90 rtl:rotate-90"}`}
        />
        {messages.panes.layoutRail}
      </button>
      <div id={CONTROLS_ID} hidden={!open} inert={!open} className="contents">
      <ToggleGroup
        type="single"
        variant="outline"
        spacing={1}
        value={mode}
        aria-label={messages.layout.groupLabel}
        // An empty value (clicking the active item) must not deselect: ignore it.
        onValueChange={(value) => {
          if (isLayoutMode(value)) onModeChange(value);
        }}
      >
        {LAYOUT_MODES.map((item) => {
          const Icon = MODE_ICONS[item];
          const active = item === mode;
          return (
            <ToggleGroupItem
              key={item}
              value={item}
              className={`${FOCUS} data-[state=on]:bg-accent data-[state=on]:font-semibold data-[state=on]:text-accent-foreground`}
            >
              <Icon aria-hidden="true" />
              {messages.layout.modes[item]}
              {/* The selected item also carries a check mark, so selection is not colour alone (R-20). */}
              {active ? <Check aria-hidden="true" /> : null}
            </ToggleGroupItem>
          );
        })}
      </ToggleGroup>

      <span className="text-xs text-muted-foreground">{status}</span>

      <div className="ms-auto flex items-center gap-3">
        <span id={HINT_ID} className="text-xs text-muted-foreground">
          {canExport ? messages.print.hint : messages.print.needsFinal}
        </span>
        <Button
          type="button"
          size="sm"
          aria-disabled={!canExport}
          className={`${FOCUS} ${canExport ? "" : "opacity-60"}`}
          aria-describedby={HINT_ID}
          onClick={() => {
            if (canExport) onDownload();
          }}
        >
          <Download aria-hidden="true" />
          {messages.print.download}
        </Button>
      </div>
      </div>

      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
    </div>
  );
}
