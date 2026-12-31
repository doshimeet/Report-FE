import { SlidersHorizontal, X } from "lucide-react";
import { TerminalWindowIcon } from "@phosphor-icons/react/dist/csr/TerminalWindow";
import { cn } from "cn";
import type { ReactNode } from "react";

import { messages } from "@/development-dataworkbench/platform/messages";
import { useViewStore } from "@/development-dataworkbench/state/view-store";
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
  const Icon = product ? TerminalWindowIcon : SlidersHorizontal;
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
        "absolute end-0 top-1/2 z-10 flex -translate-y-1/2 flex-col items-center gap-2 rounded-s-button border border-e-0 border-line-strong/40 bg-card px-2 py-3 text-ink-muted shadow-md",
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
// 2026-12-23): an icon and a switch as a phone has, blue when it is on (owner request 2026-12-31). The knob's side says it
// too, so it is not told by colour alone (R-20). The round ends are the owner's choice for this one, not a rule for buttons.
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
      className={cn(
        "flex h-8 shrink-0 items-center gap-1.5 rounded-button px-1.5 text-xs font-semibold hover:text-ink-heading pointer-coarse:h-11",
        on ? "text-ink-heading" : "text-ink-muted",
        FOCUS
      )}
    >
      <TerminalWindowIcon aria-hidden weight={on ? "fill" : "duotone"} className="size-5" />
      <span aria-hidden>{t.short}</span>
      <span
        aria-hidden
        className={cn(
          "flex h-5 w-9 items-center rounded-full p-0.5 transition-colors motion-reduce:transition-none",
          on ? "bg-chosen" : "bg-line-strong"
        )}
      >
        <span
          className={cn(
            "size-4 rounded-full bg-white shadow-sm transition-transform motion-reduce:transition-none",
            on && "translate-x-4 rtl:-translate-x-4"
          )}
        />
      </span>
    </button>
  );
}

export function PropertiesSidebar({ context }: { context: SelectionContext }) {
  const { devMode } = context;
  const asked = useViewStore((state) => state.propertyRequest !== null);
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
      {/* Properties, and below it what is selected, as a tag (owner request 2026-12-31). */}
      <div className="shrink-0 border-b border-line pb-3">
        <div className="flex h-12 items-center gap-0.5 ps-4 pe-2">
          <h2 className="me-auto min-w-0 truncate text-[0.9375rem] font-bold text-ink-heading">{messages.properties.title}</h2>
          <DevSwitch on={devMode.on} onToggle={devMode.onToggle} />
          <Button
            type="button"
            // Opened by a double click, the focus stays on the canvas or goes to the field asked for.
            autoFocus={!asked}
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
        <p className="flex px-4">
          <span title={context.title} className="truncate rounded-button bg-tint px-2 py-0.5 text-xs font-semibold text-ink-heading">
            {context.title}
          </span>
        </p>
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
