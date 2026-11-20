import type { ReactNode } from "react";
import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from "lucide-react";
import { cn } from "cn";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-ring";

// Presentational (R-27). A side pane that can be collapsed to a slim rail. The toggle is ONE button
// that never unmounts, so focus stays on it when the pane collapses or expands (R-21). It names the
// pane and the action ("Collapse properties"), carries aria-expanded and aria-controls, and shows an
// icon plus text, not colour (R-20). The content is `hidden` and `inert` while collapsed, so it
// leaves the tab order and the accessibility tree. The width change is a transition only under
// `motion-safe`. PROPOSED sizes (R-35): rail 2.75rem; the open width is set by the caller.
export function CollapsiblePane({
  id,
  side,
  open,
  onToggle,
  collapseLabel,
  expandLabel,
  railText,
  children,
}: {
  id: string;
  /** Which edge the pane sits on: sets the border and the icon direction. */
  side: "start" | "end";
  open: boolean;
  onToggle: () => void;
  /** Accessible name when open, for example "Collapse properties". */
  collapseLabel: string;
  /** Accessible name when collapsed, for example "Expand properties". */
  expandLabel: string;
  /** Visible words, shown next to the icon (open) and turned sideways in the rail (collapsed). */
  railText: string;
  children: ReactNode;
}) {
  const Icon =
    side === "start"
      ? open
        ? PanelLeftClose
        : PanelLeftOpen
      : open
        ? PanelRightClose
        : PanelRightOpen;
  return (
    <div
      className={cn(
        "flex min-h-0 min-w-0 flex-col overflow-hidden bg-card",
        side === "start" ? "border-e border-border" : "border-s border-border"
      )}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-label={open ? collapseLabel : expandLabel}
        onClick={onToggle}
        className={cn(
          "flex shrink-0 items-center gap-2 text-sm text-ink hover:bg-accent",
          open ? "min-h-11 w-full px-4" : "min-h-11 w-full justify-center",
          FOCUS
        )}
      >
        <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        {open ? <span>{railText}</span> : null}
      </button>
      {open ? null : (
        <span aria-hidden className="mt-2 text-sm font-semibold text-ink-muted [writing-mode:vertical-rl] self-center">
          {railText}
        </span>
      )}
      <div id={id} hidden={!open} inert={!open} className="flex min-h-0 flex-1 flex-col">
        {children}
      </div>
    </div>
  );
}
