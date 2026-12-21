import { Braces, SlidersHorizontal, X } from "lucide-react";
import { cn } from "cn";
import { useId, type ReactNode } from "react";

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
  /** Clears the selection, which closes the sidebar. */
  onClose: () => void;
}

// Presentational (R-27). The selection's properties, on the right of the canvas (reviewer feedback
// 2026-12-12; it replaces the Properties tab of the left sidebar). It shows only while something is
// selected. From 1024px it sits beside the canvas; below that it lies over it, so the canvas keeps
// its width. PROPOSED (R-35): 20rem wide, as the left sidebar is at its widest; 28rem in Dev mode, whose
// lines are longer, on a window wide enough that the dock still fits on the canvas.
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

// Properties or Dev mode: a switch with both names on it, whose thumb slides to the one shown (owner
// request 2026-12-20). Native radio inputs, so the arrow keys and the checked state come from the browser
// (R-21). The thumb and the bold name mark the choice, not only the hue (R-20); it slides only under
// motion-safe.
function ViewSwitch({ devMode, onToggle }: { devMode: boolean; onToggle: () => void }) {
  const name = useId();
  const t = messages.uiTree;
  const views = [
    { on: false, label: messages.properties.title, hint: undefined, Icon: SlidersHorizontal },
    { on: true, label: t.open, hint: t.openLabel, Icon: Braces },
  ];
  return (
    // Tabs with a line under the chosen one, as in the owner's reference (2026-12-20).
    <div role="radiogroup" aria-label={t.switchLabel} className="flex shrink-0 gap-1 border-b border-line px-4 pt-2">
      {views.map(({ on, label, hint, Icon }) => (
        <label key={label} title={hint} className="relative flex cursor-pointer pb-2">
          <input type="radio" name={name} checked={devMode === on} onChange={onToggle} className="peer sr-only" />
          <span
            className={cn(
              "flex min-h-8 items-center gap-1.5 rounded-[10px] border px-3 text-sm transition-colors pointer-coarse:min-h-11",
              "peer-focus-visible:outline-2 peer-focus-visible:outline-solid peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring",
              devMode === on
                ? "border-line bg-card font-semibold text-ink-heading shadow-xs"
                : "border-transparent font-medium text-ink-muted hover:text-ink"
            )}
          >
            <Icon aria-hidden className="size-3.5 shrink-0" />
            {label}
          </span>
          {devMode === on ? <span aria-hidden className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-ink-heading" /> : null}
        </label>
      ))}
    </div>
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
        <Button
          type="button"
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
      <ViewSwitch devMode={devMode.on} onToggle={devMode.onToggle} />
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
