import { useLayoutEffect, useRef, type ReactNode } from "react";
import { EyeOff, MoreHorizontal, Sparkles } from "lucide-react";
import { cn } from "cn";

import { isBusy, type RunStage } from "@/development-dataworkbench/domain/generation";
import { MAX_WIDGET_HEIGHT, fitsContent, minWidgetHeight, widgetHeight, type WidgetModel } from "@/development-dataworkbench/domain/widget";
import { sectionOf } from "@/development-dataworkbench/domain/report-sections";
import { messages } from "@/development-dataworkbench/platform/messages";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

import { isSecondClick, pressedAt, type Pressed } from "./double-click";
import { WidgetProposedBody } from "./WidgetProposedBody";
import { WidgetStateBody } from "./WidgetStateBody";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

// Presentational (R-27). A single element on the page (owner request 2026-12-20, as in Canva): the text,
// figure, chart or picture alone, with no card, no title and no header. Only a widget of several elements
// has those. One line under it says what the data is and where it comes from (R-10), since there is no title
// to say so. While it is selected it has one outline and one menu button inside it, which holds everything
// else. The button also shows on hover and on keyboard focus (R-21).
export function ElementShell({
  widget,
  selected,
  editing = false,
  onStartText,
  onOpenProperties,
  caption,
  runStage,
  claimCount = 0,
  onRetry,
  failedReason,
  menu,
  onReviewProposal,
  onFit,
  children,
}: {
  widget: WidgetModel;
  selected: boolean;
  /** Its text is being typed into. */
  editing?: boolean;
  /** A click on a text starts typing into it, at the point of the click. Absent for what is not a text. */
  onStartText?: (id: string, point: { x: number; y: number }) => void;
  /** A double click: shows the properties of the element (owner request 2026-12-28). Absent in the print copy. */
  onOpenProperties?: (id: string, pressed: Pressed) => void;
  /** What the data is and its source. Empty for a text written by hand and for a picture. */
  caption: string;
  runStage?: RunStage;
  claimCount?: number;
  onRetry?: (id: string) => void;
  failedReason?: string;
  /** What the menu holds. Absent in the print copy and where the report is only read. */
  menu?: ReactNode;
  /** A proposal for this element waits for a decision: opens it. */
  onReviewProposal?: () => void;
  /** The height of a text or a figure, each time it changes, so its box is never taller than it. */
  onFit?: (id: string, height: number) => void;
  children: ReactNode;
}) {
  const title = widget.title || messages.widget.untitled;
  // A section of the report stands under its heading. Any other element has none.
  const section = sectionOf(widget);
  const busy = isBusy(runStage);
  const waiting = runStage !== undefined && runStage !== "done";
  // A text with nothing in it yet opens for typing too.
  const proposed = widget.proposed === true && runStage === undefined && !editing;
  const fits = fitsContent(widget) && !waiting && !proposed;

  const inner = useRef<HTMLDivElement>(null);
  const height = widgetHeight(widget);
  const measures = fits && onFit !== undefined;
  const report = useRef<() => void>(() => {});
  // After every draw too: a new height from elsewhere changes the box and not what is in it. Before the draw is
  // seen, so the box is never shown at the wrong height first.
  useLayoutEffect(() => {
    report.current = () => {
      const node = inner.current;
      if (!measures || !node) return;
      // The canvas zoom does not change offsetHeight, so this is in canvas units.
      const wanted = Math.min(MAX_WIDGET_HEIGHT, Math.max(minWidgetHeight(widget), node.offsetHeight));
      if (Math.abs(wanted - height) > 1) onFit(widget.id, wanted);
    };
    report.current();
  });
  useLayoutEffect(() => {
    const node = inner.current;
    if (!measures || !node) return;
    const observer = new ResizeObserver(() => report.current());
    observer.observe(node);
    return () => observer.disconnect();
  }, [measures]);

  return (
    <article
      aria-label={title}
      data-element-frame
      data-editing-widget={editing ? widget.id : undefined}
      data-selected={selected}
      data-hidden={widget.hidden}
      className={cn(
        "group/element relative h-full w-full rounded-[4px] text-ink",
        menu !== undefined && !selected && "hover:outline-1 hover:outline-offset-4 hover:outline-dashed hover:outline-primary/50",
        selected && "outline-2 outline-offset-4 outline-solid outline-primary",
        widget.hidden && "outline-1 outline-offset-4 outline-dashed outline-line-strong"
      )}
    >
      <div
        role="region"
        data-widget-content
        aria-label={messages.widget.contentLabel}
        aria-busy={busy}
        tabIndex={0}
        // No `nodrag`: an element has no header, so it is moved by its content.
        onClick={(event) => {
          if (onStartText && !editing && !waiting) onStartText(widget.id, { x: event.clientX, y: event.clientY });
          const pressed = onOpenProperties && !busy && isSecondClick(event) ? pressedAt(event) : null;
          if (pressed) onOpenProperties?.(widget.id, pressed);
        }}
        className={cn("nowheel h-full overflow-auto text-sm", onStartText && "cursor-text", widget.hidden && "grayscale", FOCUS)}
      >
        <div ref={inner} className={cn("flex flex-col gap-1", !fits && "h-full")}>
          {section ? (
            <h2 data-section-heading={section.id} className="mb-1 shrink-0 text-2xl leading-8 font-bold tracking-[-0.01em] text-balance break-words text-ink-heading">
              {title}
            </h2>
          ) : null}
          <div data-section="content" className={cn("min-w-0", !fits && "min-h-0 flex-1 overflow-auto")}>
            {waiting ? (
              <WidgetStateBody
                stage={runStage}
                title={title}
                claimCount={claimCount}
                reason={failedReason}
                onRetry={onRetry ? () => onRetry(widget.id) : undefined}
              />
            ) : proposed ? (
              <WidgetProposedBody type={widget.content.type} />
            ) : (
              children
            )}
          </div>
          {caption && !waiting && !proposed ? (
            <p title={caption} className="line-clamp-3 shrink-0 text-xs leading-snug text-ink-muted">
              {caption}
            </p>
          ) : null}
        </div>
      </div>
      {menu !== undefined ? (
        <div
          className={cn(
            "nodrag absolute flex items-center gap-1 transition-opacity focus-within:opacity-100 group-hover/element:opacity-100 has-[[data-state=open]]:opacity-100",
            // On the corner of a text or a figure, where it covers no words. Inside anything larger.
            fits ? "-end-6 -top-5" : "end-0 top-0",
            !selected && !widget.hidden && onReviewProposal === undefined && "opacity-0"
          )}
        >
          {widget.hidden ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-1.5 py-0.5 text-xs font-medium">
              <EyeOff aria-hidden className="size-3" />
              {messages.widget.hidden}
            </span>
          ) : null}
          {onReviewProposal ? (
            <button
              type="button"
              aria-label={messages.widget.proposal.pendingLabel(title)}
              onClick={onReviewProposal}
              className={cn("inline-flex items-center gap-1 rounded-button border-2 border-primary bg-card px-2 py-0.5 text-xs font-semibold hover:bg-accent", FOCUS)}
            >
              <Sparkles aria-hidden className="size-3" />
              {messages.widget.proposal.pendingChip}
            </button>
          ) : null}
          <Popover>
            <PopoverTrigger
              aria-label={messages.element.menu(title)}
              title={messages.element.menu(title)}
              data-widget-actions={widget.id}
              className={cn(
                "inline-flex size-7 items-center justify-center rounded-button border border-border bg-card text-foreground shadow-sm hover:bg-accent data-[state=open]:bg-accent pointer-coarse:size-11",
                FOCUS
              )}
            >
              <MoreHorizontal aria-hidden className="size-4" />
            </PopoverTrigger>
            <PopoverContent
              side="right"
              align="start"
              aria-label={messages.element.menu(title)}
              // Drawn outside the canvas, but its events still reach the element it belongs to.
              onClick={(event) => event.stopPropagation()}
              onPointerDown={(event) => event.stopPropagation()}
              onKeyDown={(event) => event.stopPropagation()}
              className="nodrag nopan nowheel grid w-64 gap-3"
            >
              {menu}
            </PopoverContent>
          </Popover>
        </div>
      ) : null}
    </article>
  );
}
