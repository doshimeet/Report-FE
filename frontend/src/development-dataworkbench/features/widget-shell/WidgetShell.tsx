import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import {
  ArrowDown,
  ArrowUp,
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

import { WidgetCard, type TextSection } from "@/product-viewer/WidgetCard";

import { WidgetProposedBody } from "./WidgetProposedBody";
import { InlineText } from "./InlineText";
import { WidgetStateBody } from "./WidgetStateBody";
import { WidgetTicks } from "./WidgetTicks";
import { sectionTextClass, sectionTextStyle } from "./section-style";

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
// `highlight` token, with text that reads on it in light and dark), the button reads as pressed, and the header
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
  /** Why the assistant cannot change this widget. Absent when it can. */
  refineNot?: string;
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
  icon,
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
  // The Verified and Done chips left the footer for the ticks beside the pencil (owner request 2026-12-14),
  // so a finished widget has no footer and no padding under its content.
  const hasFooter = pendingProposal || proposed || widget.isSample;

  const sections = widget.sections;

  function sectionText(id: TextSection, outside: boolean) {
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

  const controls = (
    <div className="flex shrink-0 items-center gap-1">
      {/* Edit mode says so in words, not only with the yellow pencil (R-20). */}
      {editing ? (
        <span className="inline-flex shrink-0 items-center rounded-full border border-foreground bg-highlight px-1.5 py-0.5 text-xs font-semibold text-foreground">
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
      {runStage === "done" && !proposed ? (
        <WidgetTicks
          title={title}
          verified={onOpenEvidence !== undefined}
          total={verifiedCount?.m ?? null}
          onOpenEvidence={onOpenEvidence ? () => onOpenEvidence(widget.id) : undefined}
        />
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
              ? "border-foreground bg-highlight text-foreground"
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
            {/* Change visual is in Properties only (owner request 2026-12-20). */}
            <DropdownMenuItem
              disabled={busy || proposed || actions.refineNot !== undefined}
              onSelect={actions.onRefine}
            >
              <Sparkles aria-hidden />
              {pendingProposal
                ? messages.widget.actions.reviewProposal
                : actions.refineNot
                  ? messages.widget.actions.refineNot(actions.refineNot)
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
  );

  const footer = hasFooter ? (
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
      {widget.isSample && !proposed ? (
        <span className="shrink-0 rounded-full border border-border px-1.5 py-0.5">
          {messages.widget.sampleData}
        </span>
      ) : null}
    </footer>
  ) : null;

  return (
    <WidgetCard
      widget={widget}
      tone={tone}
      hue={hue}
      icon={icon}
      selected={selected}
      editing={editing}
      busy={busy}
      text={sectionText}
      frame={frame}
      controls={controls}
      footer={footer}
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
    </WidgetCard>
  );
}
