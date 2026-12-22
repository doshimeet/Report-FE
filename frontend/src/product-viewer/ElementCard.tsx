import type { MouseEvent, ReactNode, Ref } from "react";
import { cn } from "cn";

import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

/**
 * A single element on the page (owner request 2026-12-20): the text, figure, chart or picture alone, with no
 * card and no title. One line under it says what the data is and where it comes from (R-10). Read only by
 * itself. The workbench's ElementShell adds selection, typing and its menu.
 */
export function ElementCard({
  widget,
  caption,
  fits,
  selected = false,
  editing = false,
  busy = false,
  hoverable = false,
  typeable = false,
  innerRef,
  onClick,
  overlay,
  children,
}: {
  widget: WidgetModel;
  caption: string;
  /** A text or a figure: as high as what is in it. Anything else fills its box. */
  fits: boolean;
  selected?: boolean;
  editing?: boolean;
  busy?: boolean;
  /** Shows an outline under the pointer. */
  hoverable?: boolean;
  typeable?: boolean;
  /** What is in it, to measure its height. */
  innerRef?: Ref<HTMLDivElement>;
  onClick?: (event: MouseEvent) => void;
  /** Over its corner, such as the editor's menu. */
  overlay?: ReactNode;
  children: ReactNode;
}) {
  return (
    <article
      aria-label={widget.title || messages.widget.untitled}
      data-element-frame
      data-editing-widget={editing ? widget.id : undefined}
      data-selected={selected}
      data-hidden={widget.hidden}
      className={cn(
        "group/element relative h-full w-full rounded-[4px] text-ink motion-safe:animate-in motion-safe:fade-in",
        hoverable && !selected && "hover:outline-1 hover:outline-offset-4 hover:outline-dashed hover:outline-primary/50",
        selected && "outline-2 outline-offset-4 outline-solid outline-ring",
        widget.hidden && "outline-1 outline-offset-4 outline-dashed outline-line-strong"
      )}
    >
      <div
        role="region"
        data-widget-content
        aria-label={messages.widget.contentLabel}
        aria-busy={busy}
        tabIndex={0}
        // No `nodrag`: an element has no header, so on the canvas it is moved by its content.
        onClick={onClick}
        className={cn("nowheel h-full overflow-auto text-sm", typeable && "cursor-text", widget.hidden && "grayscale", FOCUS)}
      >
        <div ref={innerRef} className={cn("flex flex-col gap-1", !fits && "h-full")}>
          <div data-section="content" className={cn("min-w-0", !fits && "min-h-0 flex-1 overflow-auto")}>
            {children}
          </div>
          {caption ? (
            <p title={caption} className="line-clamp-2 shrink-0 text-xs leading-snug text-ink-muted">
              {caption}
            </p>
          ) : null}
        </div>
      </div>
      {overlay}
    </article>
  );
}
