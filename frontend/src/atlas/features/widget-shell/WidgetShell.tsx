import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import {
  ChartColumn,
  Check,
  Columns2,
  Eye,
  EyeOff,
  FileSearch,
  History,
  Maximize2,
  MoreHorizontal,
  Pencil,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { cn } from "cn";

import { isBusy, type RunStage } from "@/atlas/domain/generation";
import {
  WIDGET_SIZES,
  isWidgetSize,
  type CardTone,
  type WidgetKind,
  type WidgetModel,
  type WidgetHue,
  type WidgetSize,
} from "@/atlas/domain/widget";
import { messages } from "@/atlas/platform/messages";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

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
/** The actions menu of a widget on the canvas (R-10). Built by the caller, which owns the store;
 *  the shell only draws it (R-27). Evidence and delete reuse `onOpenEvidence` and `onRemove`. */
export interface WidgetActions {
  /** Opens a larger read-only view of the widget. */
  onExpand: () => void;
  /** Sets a preset width (third, half, full) and drops any custom size. */
  onResize: (size: WidgetSize) => void;
  /** The visuals this widget's data can switch to, its own kind first. Empty when none. */
  visuals: readonly { kind: WidgetKind; label: string }[];
  onChangeVisual: (kind: WidgetKind) => void;
  /** Asks the assistant to change this widget: a proposal to accept or reject (J1 step 6). With a
   *  proposal pending, it opens that proposal instead. */
  onRefine: () => void;
  /** A proposal for this widget is waiting for a decision. */
  hasPendingProposal?: boolean;
  onToggleHidden: () => void;
}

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
  actions,
  verifiedCount,
  tone = "plain",
  hue,
  icon: Icon,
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
  /** The actions menu. Absent in the print copy; then the cross alone deletes (if given). */
  actions?: WidgetActions;
  /** "n of m values verified" (R-04), from the server's claims summary. Absent when there is none.
   *  Shown as plain text either way: fewer verified values get no warning mark (R-02). */
  verifiedCount?: { n: number; m: number } | null;
  /** The card's look, chosen by the caller from the widget type (the shell knows no types, R-29).
   *  "inset" puts the content on a pale blue panel with navy series (see globals.css). */
  tone?: CardTone;
  /** The card's soft background, chosen by the caller from the type. Absent in the print copy. */
  hue?: WidgetHue;
  /** The type's icon, shown in a chip before the title. Absent in the print copy. */
  icon?: LucideIcon;
  children: ReactNode;
}) {
  const busy = isBusy(runStage);
  // A proposed widget has its place in the structure but no data yet (until a run finishes it).
  const proposed = widget.proposed === true && runStage === undefined;
  const title = widget.title || messages.widget.untitled;
  const dim = widget.hidden ? "grayscale" : undefined;
  const showEditor = editing && editor !== undefined;
  const citation = proposed ? "" : widget.citation;
  const pendingProposal = actions?.hasPendingProposal === true;
  const hasFooter =
    pendingProposal ||
    proposed ||
    (runStage === "done" && onOpenEvidence !== undefined) ||
    runStage === "done" ||
    widget.isSample;
  return (
    // The source sits under the card, centred, as in the bento reference (owner request 2026-12-09);
    // the card fills the rest of the node.
    <div className="flex h-full w-full flex-col gap-1.5">
      <article
        aria-label={title}
        data-tone={tone}
        data-hue={hue}
        data-selected={selected}
        data-hidden={widget.hidden}
        data-editing={editing}
        className={cn(
          // Surface, border, radius and shadow come from `.widget-card` in globals.css (the
          // "iPhone widget" style, PROPOSED R-35), including the hidden look via data-hidden.
          "widget-card flex min-h-0 w-full flex-1 flex-col gap-1.5 px-2.5 py-2 text-card-foreground",
          // A new widget pops in (a short fade and zoom); skipped under reduced motion (R-20).
          "motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 motion-safe:duration-300",
          // Selection is a thick outline, not a colour change alone (R-20).
          // (The same ring shows while the React Flow node wrapper has keyboard focus: see the
          // `.react-flow__node:focus-visible` rule in globals.css, R-21.)
          selected &&
            "outline-[3px] outline-solid outline-offset-2 outline-ring",
        )}
      >
        <header className="flex items-start justify-between gap-2">
          {showEditor ? (
            <p className="text-sm font-semibold">{messages.widget.editing}</p>
          ) : (
            <div className={cn("flex min-w-0 items-start gap-2", dim)}>
              {Icon ? (
                <span
                  aria-hidden
                  className="widget-hue-chip inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-ink-heading"
                >
                  <Icon className="size-4" strokeWidth={2.25} />
                </span>
              ) : null}
              <div className="min-w-0 self-center">
                <h2 className="text-sm leading-tight font-bold tracking-[-0.005em]">
                  {title}
                </h2>
                {verifiedCount && !busy ? (
                  <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground">
                    {verifiedCount.n === verifiedCount.m ? (
                      <Check
                        aria-hidden
                        className="size-3 text-success"
                        strokeWidth={3}
                      />
                    ) : null}
                    {messages.widget.verifiedCount(
                      verifiedCount.n,
                      verifiedCount.m,
                    )}
                  </p>
                ) : null}
                {widget.description ? (
                  <p className="mt-1 text-sm text-muted-foreground">
                    {widget.description}
                  </p>
                ) : null}
              </div>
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
                onClick={() =>
                  editing ? onFocusEditor?.(widget.id) : onStartEdit(widget.id)
                }
                className={cn(
                  "nodrag inline-flex size-8 shrink-0 items-center justify-center rounded-full border transition-colors disabled:pointer-events-none disabled:opacity-50",
                  editing
                    ? "border-foreground bg-chart-7 text-foreground"
                    : "border-border bg-card text-foreground hover:bg-accent",
                  FOCUS,
                )}
              >
                <Pencil aria-hidden className="size-4" />
              </button>
            ) : null}
            {actions ? (
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label={messages.widget.actions.open(title)}
                    data-widget-actions={widget.id}
                    className={cn(
                      "nodrag inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-accent data-[state=open]:bg-accent",
                      FOCUS,
                    )}
                  >
                    <MoreHorizontal aria-hidden className="size-4" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="nodrag nowheel">
                  <DropdownMenuItem onSelect={actions.onExpand}>
                    <Maximize2 aria-hidden />
                    {messages.widget.actions.expand}
                  </DropdownMenuItem>
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger>
                      <Columns2 aria-hidden />
                      {messages.widget.actions.resize}
                    </DropdownMenuSubTrigger>
                    <DropdownMenuSubContent>
                      <DropdownMenuRadioGroup
                        value={widget.width === undefined ? widget.size : ""}
                        onValueChange={(value) => {
                          if (isWidgetSize(value)) actions.onResize(value);
                        }}
                      >
                        {WIDGET_SIZES.map((size) => (
                          <DropdownMenuRadioItem key={size} value={size}>
                            {messages.properties.sizes[size]}
                          </DropdownMenuRadioItem>
                        ))}
                      </DropdownMenuRadioGroup>
                    </DropdownMenuSubContent>
                  </DropdownMenuSub>
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger
                      disabled={actions.visuals.length < 2 || busy || proposed}
                    >
                      <ChartColumn aria-hidden />
                      {messages.widget.actions.changeVisual}
                    </DropdownMenuSubTrigger>
                    <DropdownMenuSubContent>
                      <DropdownMenuRadioGroup
                        value={widget.content.kind}
                        onValueChange={(value) => {
                          const next = actions.visuals.find(
                            (v) => v.kind === value,
                          );
                          if (next) actions.onChangeVisual(next.kind);
                        }}
                      >
                        {actions.visuals.map((v) => (
                          <DropdownMenuRadioItem key={v.kind} value={v.kind}>
                            {v.label}
                          </DropdownMenuRadioItem>
                        ))}
                      </DropdownMenuRadioGroup>
                    </DropdownMenuSubContent>
                  </DropdownMenuSub>
                  <DropdownMenuItem disabled={busy || proposed} onSelect={actions.onRefine}>
                    <Sparkles aria-hidden />
                    {pendingProposal ? messages.widget.actions.reviewProposal : messages.widget.actions.refine}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={!onOpenEvidence}
                    onSelect={() => onOpenEvidence?.(widget.id)}
                  >
                    <FileSearch aria-hidden />
                    {onOpenEvidence
                      ? messages.widget.actions.evidence
                      : messages.widget.actions.evidenceNone}
                  </DropdownMenuItem>
                  {/* R-10 lists history, but the front end has no widget versions yet (R-39). Shown,
                    disabled, with the reason in its label, so the action is not silently missing. */}
                  <DropdownMenuItem disabled>
                    <History aria-hidden />
                    {messages.widget.actions.history}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={actions.onToggleHidden}>
                    {widget.hidden ? (
                      <Eye aria-hidden />
                    ) : (
                      <EyeOff aria-hidden />
                    )}
                    {widget.hidden
                      ? messages.widget.actions.show
                      : messages.widget.actions.hide}
                  </DropdownMenuItem>
                  {onRemove ? (
                    <DropdownMenuItem
                      variant="destructive"
                      onSelect={() => onRemove(widget.id)}
                    >
                      <Trash2 aria-hidden />
                      {messages.widget.actions.remove}
                    </DropdownMenuItem>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : onRemove ? (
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
              className={cn(
                "nodrag nowheel min-h-0 flex-1 overflow-auto",
                tone === "inset" && "widget-inset",
                dim,
              )}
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

            {hasFooter ? (
              <footer
                className={cn(
                  "flex flex-wrap items-center justify-end gap-2 text-xs text-muted-foreground",
                  dim,
                )}
              >
                {pendingProposal && actions ? (
                  // Opens the proposal to accept or reject. Says it in words, not colour (R-20).
                  <button
                    type="button"
                    aria-label={messages.widget.proposal.pendingLabel(title)}
                    onClick={actions.onRefine}
                    className={cn(
                      "nodrag inline-flex shrink-0 items-center gap-1 rounded-full border-2 border-primary bg-card px-2 py-0.5 font-semibold text-foreground hover:bg-accent",
                      FOCUS,
                    )}
                  >
                    <Sparkles aria-hidden className="size-3" />
                    {messages.widget.proposal.pendingChip}
                  </button>
                ) : null}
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
                      FOCUS,
                    )}
                  >
                    <Check
                      aria-hidden
                      className="size-3 text-success"
                      strokeWidth={3}
                    />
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
            ) : null}
          </>
        )}
      </article>
      {citation ? (
        <p
          className={cn(
            "truncate px-2 text-center text-xs font-medium text-ink-muted",
            dim,
          )}
        >
          {citation}
        </p>
      ) : null}
    </div>
  );
}
