import type { ReactNode } from "react";
import { Check, EyeOff, Pencil, X } from "lucide-react";
import { cn } from "cn";

import { isBusy, type RunStage } from "@/atlas/domain/generation";
import { type WidgetModel } from "@/atlas/domain/widget";
import { messages } from "@/atlas/platform/messages";
import { Button } from "@/components/ui/button";

import { WidgetProposedBody } from "./WidgetProposedBody";
import { WidgetStateBody } from "./WidgetStateBody";

// Visible focus (R-21): `outline-none` in the shadcn base clears the width, so restate it.
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

// Presentational (R-27). The shell knows nothing about concrete widget types (R-29).
// Shows the title, content, source line and a sample-data marker (R-10, R-37).
// A hidden widget (R-11) is drawn dimmed and carries a "Hidden" chip (icon and text, not colour
// alone, R-20). It stays selectable and editable. "Dimmed" is a muted surface, a dashed border and
// greyscale content, NOT reduced opacity: opacity at 0.6 pushed the muted text and chart labels to
// about 2.5:1 and axe failed color-contrast (R-18). Greyscale keeps every text colour at its full
// contrast. PROPOSED look (R-35): bg-muted surface, dashed border, grayscale content.
//
// One edit control per widget: a pencil in a circle (the print copy has none). Off, it is a plain
// outlined circle. On, the widget is being edited in place: the circle turns yellow (the
// `data/7-yellow` token, chart-7; PROPOSED use, R-34), the button reads as pressed, and the header
// says "Editing", so the state is never colour alone (R-20). The edit form itself comes in as
// `editor`, built by the caller, because the shell knows no widget types (R-29).
export function WidgetShell({
  widget,
  selected,
  editing = false,
  editLocked = false,
  editor,
  onStartEdit,
  onFocusEditor,
  onRemove,
  runStage,
  claimCount = 0,
  onRetry,
  failedReason,
  onOpenEvidence,
  children,
}: {
  widget: WidgetModel;
  selected: boolean;
  /** This widget is being edited in place: `editor` replaces the content and footer. */
  editing?: boolean;
  /** Another widget is being edited, so this one cannot start editing yet. */
  editLocked?: boolean;
  editor?: ReactNode;
  /** The pencil. Absent in the print copy. */
  onStartEdit?: (id: string) => void;
  /** Pressing the pencil while editing sends focus back into the form. */
  onFocusEditor?: (id: string) => void;
  /** The cross: delete the widget (undoable, R-10). Absent in the print copy. */
  onRemove?: (id: string) => void;
  /** The generation stage of this widget, absent when no run covers it. Until it is "done" the
   *  content is replaced by the state body, and the widget cannot be edited (R-31). */
  runStage?: RunStage;
  /** Mock claim count for "Writing from N claims". */
  claimCount?: number;
  /** The Retry control of a failed widget (a single-widget retry, R-09). */
  onRetry?: (id: string) => void;
  /** Why the widget failed, when the default text does not say it. */
  failedReason?: string;
  /** The evidence badge on a finished widget. Absent in the print copy. */
  onOpenEvidence?: (id: string) => void;
  children: ReactNode;
}) {
  const busy = isBusy(runStage);
  // A proposed widget has its place in the structure but no data yet (until a run finishes it).
  const proposed = widget.proposed === true && runStage === undefined;
  const title = widget.title || messages.widget.untitled;
  const dim = widget.hidden ? "grayscale" : undefined;
  const showEditor = editing && editor !== undefined;
  return (
    <article
      aria-label={title}
      data-selected={selected}
      data-hidden={widget.hidden}
      data-editing={editing}
      className={cn(
        "flex h-full w-full flex-col gap-3 rounded-2xl border border-border p-4 text-card-foreground shadow-sm",
        // A new widget pops in (a short fade and zoom); skipped under reduced motion (R-20).
        "motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 motion-safe:duration-300",
        widget.hidden ? "border-dashed bg-muted" : "bg-card",
        // Selection is a thick outline, not a colour change alone (R-20).
        // (The same ring shows while the React Flow node wrapper has keyboard focus: see the
        // `.react-flow__node:focus-visible` rule in globals.css, R-21.)
        selected && "outline-[3px] outline-solid outline-offset-2 outline-ring"
      )}
    >
      <header className="flex items-start justify-between gap-2">
        {showEditor ? (
          <p className="text-sm font-semibold">{messages.widget.editing}</p>
        ) : (
          <div className={cn("min-w-0", dim)}>
            <h2 className="text-base leading-tight font-extrabold tracking-[-0.01em]">{title}</h2>
            {widget.description ? (
              <p className="mt-1 text-sm text-muted-foreground">{widget.description}</p>
            ) : null}
          </div>
        )}
        <div className="flex shrink-0 items-center gap-1">
          {widget.hidden ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-card px-1.5 py-0.5 text-xs font-medium text-foreground">
              <EyeOff aria-hidden className="size-3" />
              {messages.widget.hidden}
            </span>
          ) : null}
          {/* nodrag: pressing a control never starts a canvas drag. */}
          {onStartEdit ? (
            <button
              type="button"
              data-edit-toggle={widget.id}
              aria-label={messages.widget.edit(title)}
              aria-pressed={editing}
              disabled={(editLocked && !editing) || busy}
              onClick={() => (editing ? onFocusEditor?.(widget.id) : onStartEdit(widget.id))}
              className={cn(
                "nodrag inline-flex size-8 shrink-0 items-center justify-center rounded-full border transition-colors disabled:pointer-events-none disabled:opacity-50",
                editing
                  ? "border-foreground bg-chart-7 text-foreground"
                  : "border-border bg-card text-foreground hover:bg-accent",
                FOCUS
              )}
            >
              <Pencil aria-hidden className="size-4" />
            </button>
          ) : null}
          {onRemove ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={messages.widget.remove(title)}
              onClick={() => onRemove(widget.id)}
              className={`nodrag size-7 ${FOCUS}`}
            >
              <X aria-hidden />
            </Button>
          ) : null}
        </div>
      </header>

      {showEditor ? (
        editor
      ) : (
        <>
          {/* nodrag and nowheel: charts and scrolling text never start a canvas drag or zoom (R-17).
              The scroll region is keyboard reachable and labelled (R-21). */}
          <div
            role="region"
            aria-label={messages.widget.contentLabel}
            aria-busy={busy}
            tabIndex={0}
            className={cn("nodrag nowheel min-h-0 flex-1 overflow-auto", dim)}
          >
            {runStage !== undefined && runStage !== "done" ? (
              <WidgetStateBody
                stage={runStage}
                title={title}
                claimCount={claimCount}
                reason={failedReason}
                onRetry={onRetry ? () => onRetry(widget.id) : undefined}
              />
            ) : proposed ? (
              <WidgetProposedBody kind={widget.content.kind} />
            ) : (
              children
            )}
          </div>

          <footer
            className={cn(
              "flex items-center justify-between gap-2 text-xs text-muted-foreground",
              dim
            )}
          >
            <span>{proposed ? "" : widget.citation}</span>
            {proposed ? (
              <span className="shrink-0 rounded-full border border-dashed border-border px-1.5 py-0.5">
                {messages.widget.proposed}
              </span>
            ) : null}
            {runStage === "done" && onOpenEvidence ? (
              <button
                type="button"
                aria-label={messages.evidence.openBadge(title)}
                onClick={() => onOpenEvidence(widget.id)}
                className={cn(
                  "nodrag inline-flex shrink-0 items-center gap-1 rounded-full border border-success/40 bg-card px-2 py-0.5 font-semibold text-foreground hover:bg-accent",
                  FOCUS
                )}
              >
                <Check aria-hidden className="size-3 text-success" strokeWidth={3} />
                {messages.evidence.verified}
              </button>
            ) : null}
            {runStage === "done" ? (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border px-1.5 py-0.5 text-foreground">
                <Check aria-hidden className="size-3" />
                {messages.generation.stage.done}
              </span>
            ) : null}
            {widget.isSample && !proposed ? (
              <span className="shrink-0 rounded-full border border-border px-1.5 py-0.5">
                {messages.widget.sampleData}
              </span>
            ) : null}
          </footer>
        </>
      )}
    </article>
  );
}
