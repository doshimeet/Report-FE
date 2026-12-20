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
    <div
      role="radiogroup"
      aria-label={t.switchLabel}
      className="relative mx-4 mt-1 mb-2 grid shrink-0 grid-cols-2 rounded-md border border-line bg-surface-2 p-0.5"
    >
      <span
        aria-hidden
        className={cn(
          "absolute inset-y-0.5 start-0.5 w-[calc(50%-0.125rem)] rounded-[10px] bg-chosen shadow-sm motion-safe:transition-transform motion-safe:duration-200",
          devMode && "translate-x-full rtl:-translate-x-full"
        )}
      />
      {views.map(({ on, label, hint, Icon }) => (
        <label key={label} title={hint} className="relative flex cursor-pointer">
          <input
            type="radio"
            name={name}
            checked={devMode === on}
            onChange={onToggle}
            className="peer sr-only"
          />
          <span
            className={cn(
              "flex min-h-7 w-full items-center justify-center gap-1.5 rounded-[10px] px-2 text-xs transition-colors pointer-coarse:min-h-11",
              "peer-focus-visible:outline-2 peer-focus-visible:outline-solid peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring",
              devMode === on ? "font-semibold text-white" : "font-medium text-ink-muted hover:text-ink"
            )}
          >
            <Icon aria-hidden className="size-3.5 shrink-0" />
            {label}
          </span>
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
        "absolute inset-y-0 end-0 z-20 flex shrink-0 flex-col border-s border-line bg-page lg:static",
        "w-[min(20rem,calc(100vw-4.5rem))]",
        devMode.on && "min-[1700px]:w-[28rem]"
      )}
    >
      <div className="flex items-center gap-1 px-4 pt-3 pb-1">
        <p className="me-auto min-w-0 truncate text-[0.9375rem] font-bold text-ink-heading">{context.title}</p>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={messages.chat.closeProperties}
          title={messages.chat.closeProperties}
          onClick={context.onClose}
          className={`text-ink-muted ${FOCUS}`}
        >
          <X aria-hidden className="size-5" />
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
