import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import {
  ArrowDown,
  ArrowUp,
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

import { isBusy, type RunStage } from "@/development-dataworkbench/domain/generation";
import {
  WIDGET_SIZES,
  isWidgetSize,
  type CardTone,
  type WidgetKind,
  type WidgetModel,
  type WidgetHue,
  type WidgetSize,
} from "@/development-dataworkbench/domain/widget";
import {
  resolvedSectionStyle,
  visibleSections,
  type SectionId,
} from "@/development-dataworkbench/domain/widget-sections";
import { messages } from "@/development-dataworkbench/platform/messages";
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
import { InlineText } from "./InlineText";
import { WidgetStateBody } from "./WidgetStateBody";
import { sectionTextClass, sectionTextStyle } from "./section-style";

// Visible focus (R-21): `outline-none` in the shadcn base clears the width, so restate it.
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

// One line on a low card, three on a narrow one (PROPOSED, R-35).
const CLAMP =
  "[@container_(max-height:300px)]:line-clamp-1 [@container_(max-width:320px)_and_(min-height:301px)]:line-clamp-3";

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
// says "Editing", so the state is never colour alone (R-20). Edit mode types straight into the card
// (owner request 2026-12-11, Canva-style): the title, description and source become fields, and a
// text widget's own text too (its body, given by the caller as `children`, R-29). Size and data stay
// in Properties; formatting is the format bar over the canvas. No Save: each field applies when it
// loses focus, and the pressed pencil or Escape leaves edit mode.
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
  apiText = false,
  typeableContent = false,
  onStartEdit,
  onDoneEdit,
  onEditText,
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
  selectedSection = null,
  onSelectSection,
  move,
  children,
}: {
  widget: WidgetModel;
  selected: boolean;
  /** This widget is in edit mode: its title, description and source (and a text widget's text,
   *  through `children`) are typed into in place. */
  editing?: boolean;
  /** Another widget is being edited, so this one cannot start editing yet. */
  editLocked?: boolean;
  /** The description and the source come from the API: they are not typed into. */
  apiText?: boolean;
  /** The content is the person's own text (a text widget): in edit mode it shows for typing even
   *  while the widget is still proposed. Chosen by the caller (R-29). */
  typeableContent?: boolean;
  /** The pencil, and a double click on a section. Absent in the print copy. */
  onStartEdit?: (id: string) => void;
  /** The pressed pencil, or Escape in a field: leave edit mode. */
  onDoneEdit?: (id: string) => void;
  /** A typed title, description or source, applied when its field loses focus. */
  onEditText?: (
    id: string,
    patch: { title?: string; description?: string; citation?: string },
  ) => void;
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
  /** The section being formatted (Canva-style), drawn with a dashed outline while selected. */
  selectedSection?: SectionId | null;
  /** Clicking a section picks it for the format bar. Absent in the print copy. */
  onSelectSection?: (id: SectionId) => void;
  /** The arrows beside the pencil, shown while selected: one place earlier or later in the report.
   *  At an end the arrow is aria-disabled but still says so when pressed. Absent in the print copy. */
  move?: {
    earlier: () => void;
    later: () => void;
    atStart: boolean;
    atEnd: boolean;
  };
  children: ReactNode;
}) {
  const busy = isBusy(runStage);
  // A proposed widget has its place in the structure but no data yet (until a run finishes it).
  const proposed = widget.proposed === true && runStage === undefined;
  const title = widget.title || messages.widget.untitled;
  const dim = widget.hidden ? "grayscale" : undefined;
  // Edit mode types into the card itself (owner request 2026-12-11): no form.
  const typing = editing && onEditText !== undefined && !busy;
  const done = onDoneEdit ? () => onDoneEdit(widget.id) : undefined;
  const citation = proposed ? "" : widget.citation;
  const pendingProposal = actions?.hasPendingProposal === true;
  const hasFooter =
    pendingProposal ||
    proposed ||
    (runStage === "done" && onOpenEvidence !== undefined) ||
    runStage === "done" ||
    widget.isSample;

  // Sections (owner request 2026-12-11): title, description, content and source, in the widget's
  // order, each with its own formatting, any but the content removable (domain/widget-sections).
  // The leading title and description stay in the header beside the type chip; the source keeps
  // its place under the card while it is last; everything else flows inside the card.
  const sections = widget.sections;
  const order = visibleSections(sections);
  const lead: SectionId[] = [];
  for (const id of order) {
    if (id !== "title" && id !== "description") break;
    lead.push(id);
  }
  const rest = order.slice(lead.length);
  const sourceOutside = rest[rest.length - 1] === "source";
  const flow = sourceOutside ? rest.slice(0, -1) : rest;

  function sectionText(id: Exclude<SectionId, "content">, outside = false) {
    const style = resolvedSectionStyle(sections, id);
    const look = sectionTextClass(style);
    const css = sectionTextStyle(id, style);
    const name = messages.sections.names[id];
    if (id === "title") {
      return (
        <InlineText
          as="h2"
          value={typing ? widget.title : title}
          editing={typing}
          label={name}
          placeholder={messages.widget.untitled}
          onCommit={(text) => onEditText?.(widget.id, { title: text })}
          onDone={done}
          className={cn("leading-tight tracking-[-0.005em]", look)}
          style={css}
        />
      );
    }
    if (id === "description") {
      const canType = typing && !apiText;
      return widget.description || canType ? (
        <InlineText
          value={widget.description}
          editing={canType}
          multiline
          label={name}
          placeholder={messages.sections.addDescription}
          onCommit={(text) => onEditText?.(widget.id, { description: text })}
          onDone={done}
          // On a small card the description gives its room to the content; all of it is in Properties.
          className={cn("leading-snug", !canType && CLAMP, look)}
          style={css}
        />
      ) : null;
    }
    const canType = typing && !apiText && !proposed;
    return citation || canType ? (
      <InlineText
        value={citation}
        editing={canType}
        multiline
        label={name}
        placeholder={messages.sections.addSource}
        onCommit={(text) => onEditText?.(widget.id, { citation: text })}
        onDone={done}
        className={cn(
          "leading-snug",
          outside && !canType && "truncate px-2",
          outside && canType && "px-2",
          look,
        )}
        style={css}
      />
    ) : null;
  }

  // A section's frame: a click picks it for the format bar (the keyboard way is the section list
  // in Properties and the bar's own section picker). The picked one has a dashed outline, so the
  // state is not colour alone (R-20).
  function frame(id: SectionId, child: ReactNode, className?: string) {
    if (child === null) return null;
    const active = selected && selectedSection === id;
    return (
      <div
        key={id}
        data-section={id}
        data-section-selected={active || undefined}
        onClick={
          onSelectSection && selected ? () => onSelectSection(id) : undefined
        }
        // A double click starts typing into the section, as in Canva (the pencil is the keyboard way).
        onDoubleClick={
          onStartEdit && !editing && !editLocked && !busy
            ? () => {
                onSelectSection?.(id);
                onStartEdit(widget.id);
              }
            : undefined
        }
        className={cn(
          "rounded-md",
          onSelectSection &&
            selected &&
            "cursor-pointer hover:outline-1 hover:outline-offset-2 hover:outline-dashed hover:outline-primary/50",
          active && "outline-2 outline-offset-2 outline-dashed outline-primary",
          className,
        )}
      >
        {child}
      </div>
    );
  }

  const contentRegion = (
    <>
      {/* nodrag and nowheel: charts and scrolling text never start a canvas drag or zoom (R-17).
        The scroll region is keyboard reachable and labelled (R-21). */}
      <div
        role="region"
        data-widget-content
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
        ) : proposed && !(typing && typeableContent) ? (
          <WidgetProposedBody kind={widget.content.kind} />
        ) : (
          children
        )}
      </div>
    </>
  );

  return (
    // The source sits under the card, centred, as in the bento reference (owner request 2026-12-09);
    // the card fills the rest of the node.
    <div
      className="[container-type:size] flex h-full w-full flex-col gap-1.5"
      data-editing-widget={editing ? widget.id : undefined}
    >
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
          {
            <div className={cn("flex min-w-0 flex-1 items-start gap-2", dim)}>
              {Icon ? (
                <span
                  aria-hidden
                  className="widget-hue-chip inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-ink-heading"
                >
                  <Icon className="size-4" strokeWidth={2.25} />
                </span>
              ) : null}
              <div className="flex min-w-0 flex-1 flex-col gap-1 self-center">
                {lead.map((id) =>
                  frame(id, sectionText(id as "title" | "description")),
                )}
                {verifiedCount && !busy ? (
                  <p className="inline-flex items-center gap-1 text-xs text-muted-foreground">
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
              </div>
            </div>
          }
          <div className="flex shrink-0 items-center gap-1">
            {/* Edit mode says so in words, not only with the yellow pencil (R-20). */}
            {editing ? (
              <span className="inline-flex shrink-0 items-center rounded-full border border-foreground bg-chart-7 px-1.5 py-0.5 text-xs font-semibold text-foreground">
                {messages.widget.editing}
              </span>
            ) : null}
            {widget.hidden ? (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-card px-1.5 py-0.5 text-xs font-medium text-foreground">
                <EyeOff aria-hidden className="size-3" />
                {messages.widget.hidden}
              </span>
            ) : null}
            {/* The move arrows beside the pencil (owner request 2026-12-11): one place earlier or
                later in the report. aria-disabled (not disabled) at an end, so focus stays. */}
            {selected && move ? (
              <>
                <button
                  type="button"
                  aria-label={messages.sections.moveEarlier(title)}
                  title={messages.sections.moveEarlier(title)}
                  aria-disabled={move.atStart}
                  onClick={move.earlier}
                  className={cn(
                    "nodrag inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground hover:bg-accent",
                    move.atStart && "opacity-50",
                    FOCUS,
                  )}
                >
                  <ArrowUp aria-hidden className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label={messages.sections.moveLater(title)}
                  title={messages.sections.moveLater(title)}
                  aria-disabled={move.atEnd}
                  onClick={move.later}
                  className={cn(
                    "nodrag inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground hover:bg-accent",
                    move.atEnd && "opacity-50",
                    FOCUS,
                  )}
                >
                  <ArrowDown aria-hidden className="size-4" />
                </button>
              </>
            ) : null}
            {/* nodrag: pressing a control never starts a canvas drag. */}
            {onStartEdit ? (
              <button
                type="button"
                data-edit-toggle={widget.id}
                aria-label={
                  editing
                    ? messages.widget.doneEditing(title)
                    : messages.widget.edit(title)
                }
                title={
                  editing
                    ? messages.widget.doneEditing(title)
                    : messages.widget.edit(title)
                }
                aria-pressed={editing}
                disabled={(editLocked && !editing) || busy}
                onClick={() => (editing ? done?.() : onStartEdit(widget.id))}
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
                  <DropdownMenuItem
                    disabled={busy || proposed}
                    onSelect={actions.onRefine}
                  >
                    <Sparkles aria-hidden />
                    {pendingProposal
                      ? messages.widget.actions.reviewProposal
                      : messages.widget.actions.refine}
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

        {
          <>
            {flow.map((id) =>
              id === "content"
                ? frame(id, contentRegion, "flex min-h-0 flex-1 flex-col")
                : frame(id, sectionText(id), dim),
            )}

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
        }
      </article>
      {sourceOutside ? frame("source", sectionText("source", true), dim) : null}
    </div>
  );
}
