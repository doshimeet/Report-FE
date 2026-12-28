import { Braces, SlidersHorizontal, X } from "lucide-react";
import { cn } from "cn";
import type { ReactNode } from "react";

import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";

/** What is selected on the canvas (a widget or a page), and its properties. */
export interface SelectionContext {
  /** Changes with the selection, so a new one starts at the top of its properties. */
  key: string;
  /** The header: what is selected, for example the widget's title or "Page 2". */
  title: string;
  content: ReactNode;
  /** Dev mode, the selection's JSON in place of its properties (owner request 2026-12-20). It stays on
   *  while the selection changes. */
  devMode: { on: boolean; onToggle: () => void; content: ReactNode };
  /** Closes the properties. What is selected stays selected. */
  onClose: () => void;
  /** Nothing is selected: there are no properties, only the whole product in Dev mode (owner request 2026-12-24). */
  productOnly?: boolean;
}

// Presentational (R-27). The selection's properties, on the right of the canvas (reviewer feedback
// 2026-12-12; it replaces the Properties tab of the left sidebar). It shows once its tab was pressed, while
// something is selected. From 1024px it sits beside the canvas; below that it lies over it, so the canvas keeps
// its width. PROPOSED (R-35): 20rem wide, as the left sidebar is at its widest; 28rem in Dev mode, whose
// lines are longer, on a window wide enough that the dock still fits on the canvas.
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

/** The small tab at the right edge of the canvas while something is selected: it opens the properties (owner
 *  request 2026-12-23), so a click on the canvas only selects. */
export function PropertiesTab({
  title,
  onOpen,
  focused,
  product = false,
}: {
  title: string;
  onOpen: () => void;
  /** Takes the focus back when the properties close. */
  focused: boolean;
  /** Nothing is selected: the tab opens the whole product in Dev mode. */
  product?: boolean;
}) {
  const label = product ? messages.uiTree.openProduct : messages.properties.openFor(title);
  const Icon = product ? Braces : SlidersHorizontal;
  return (
    <button
      type="button"
      data-properties-tab
      data-enter="right"
      autoFocus={focused}
      aria-label={label}
      title={label}
      onClick={onOpen}
      className={cn(
        "absolute end-0 top-1/2 z-10 flex -translate-y-1/2 flex-col items-center gap-2 rounded-s-xl border border-e-0 border-line-strong/40 bg-card px-2 py-3 text-ink-muted shadow-md",
        "transition-[padding,color] hover:pe-3 hover:text-ink-heading pointer-coarse:min-w-11",
        FOCUS
      )}
    >
      <Icon aria-hidden className="size-4 shrink-0" />
      <span className="text-xs font-semibold [writing-mode:vertical-rl]">{product ? messages.uiTree.title : messages.properties.title}</span>
    </button>
  );
}

// Dev mode is a small switch beside the name of what is selected, not a view of its own (owner request
// 2026-12-23). Its thumb carries the braces and slides over; the track fills and the word turns bold, so it is
// not told by colour alone (R-20).
function DevSwitch({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  const t = messages.uiTree;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={t.open}
      title={t.openLabel}
      onClick={onToggle}
      className={cn("group flex h-8 shrink-0 items-center gap-1.5 rounded-full px-1.5 pointer-coarse:h-11", FOCUS)}
    >
      <span className={cn("font-mono text-[0.6875rem] tracking-wide", on ? "font-bold text-ink-heading" : "text-ink-muted group-hover:text-ink")}>{t.short}</span>
      <span
        aria-hidden
        className={cn(
          "relative h-5 w-9 rounded-full border transition-colors",
          on ? "border-ink-heading bg-ink-heading" : "border-line-strong/60 bg-surface-2 group-hover:border-line-strong"
        )}
      >
        <span
          className={cn(
            "absolute start-px top-px grid size-4 place-items-center rounded-full shadow-sm motion-safe:transition-transform motion-safe:duration-200",
            on ? "translate-x-4 bg-card text-ink-heading rtl:-translate-x-4" : "bg-card text-ink-muted"
          )}
        >
          <Braces className="size-2.5" strokeWidth={2.75} />
        </span>
      </span>
    </button>
  );
}

export function PropertiesSidebar({ context }: { context: SelectionContext }) {
  const { devMode } = context;
  return (
    <aside
      data-enter="right"
      data-properties
      aria-label={messages.properties.title}
      className={cn(
        "absolute inset-y-0 end-0 z-20 flex shrink-0 flex-col border-s border-line bg-card lg:static",
        "w-[min(20rem,calc(100vw-4.5rem))]",
        devMode.on && "min-[1700px]:w-[28rem]"
      )}
    >
      {/* Where this is: Properties, then what is selected (owner's reference, 2026-12-20). */}
      <div className="flex items-center gap-1 border-b border-line px-4 py-2.5">
        <p className="me-auto flex min-w-0 items-baseline gap-1.5 text-[0.9375rem]">
          <span className="shrink-0 text-ink-muted">{messages.properties.title}</span>
          <span aria-hidden className="shrink-0 text-ink-muted">/</span>
          <span className="min-w-0 truncate font-semibold text-ink-heading">{context.title}</span>
        </p>
        <DevSwitch on={devMode.on} onToggle={devMode.onToggle} />
        <Button
          type="button"
          autoFocus
          variant="ghost"
          size="icon-sm"
          aria-label={messages.chat.closeProperties}
          title={messages.chat.closeProperties}
          onClick={context.onClose}
          className={`text-ink-muted ${FOCUS}`}
        >
          <X aria-hidden className="size-4" />
        </Button>
      </div>
      {devMode.on ? (
        devMode.content
      ) : (
        <div key={context.key} className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
          {context.content}
        </div>
      )}
    </aside>
  );
}
