// Pure TypeScript: no React in the domain layer (R-28).
//
// A proposal: what the assistant suggests for ONE widget (J1 step 6, principle "every AI action is
// a proposal"). It replaces nothing until accepted; a rejected one stays in the history.
// The shape is the owner's choice of 2026-12-10 for open question Q2: the WHOLE new widget content,
// shown before and after, not a diff. The server's proposal (C15 to C18) may still differ.
//
// SIMULATED: there is no assistant yet, so `simulateProposal` reads a few keywords from the
// instruction. It never invents numbers: a visual change keeps the same rows, "shorter" cuts the
// existing text, and anything else only records the instruction, which the view says plainly.

import { createBlock } from "./rich-text";
import { isVisualKind, switchVisualContent } from "./visual";
import type { WidgetContent, WidgetKind, WidgetModel } from "./widget";

/** The parts of a widget a proposal can change. Layout (size, place, page break) is never part of it. */
export interface WidgetSnapshot {
  title: string;
  description: string;
  citation: string;
  content: WidgetContent;
}

/** What the simulation changed, for the view to describe. */
export type ProposalChange =
  | { type: "visual"; kind: WidgetKind }
  | { type: "title" }
  | { type: "shorter" }
  /** Nothing the simulation can do: the instruction is only recorded. */
  | { type: "noted" };

export type ProposalStatus = "pending" | "accepted" | "rejected";

export interface WidgetProposal {
  id: string;
  widgetId: string;
  /** The person's instruction, as typed. */
  instruction: string;
  status: ProposalStatus;
  /** The widget when the proposal was made. Accepting is refused if the widget moved on. */
  before: WidgetSnapshot;
  proposed: WidgetSnapshot;
  changes: ProposalChange[];
  createdAt: string;
  decidedAt: string | null;
}

export function snapshotOf(widget: WidgetModel): WidgetSnapshot {
  return {
    title: widget.title,
    description: widget.description,
    citation: widget.citation,
    content: widget.content,
  };
}

/** Whether the widget still says what it said when the proposal was made. */
export function isCurrentFor(proposal: WidgetProposal, widget: WidgetModel): boolean {
  return JSON.stringify(snapshotOf(widget)) === JSON.stringify(proposal.before);
}

// Words that name a visual, checked in this order ("data table" before "table").
const VISUAL_WORDS: { pattern: RegExp; kind: WidgetKind }[] = [
  { pattern: /\bline\b/i, kind: "line" },
  { pattern: /\barea\b/i, kind: "area" },
  { pattern: /\bpie\b|\bdonut\b/i, kind: "pie" },
  { pattern: /\btable\b/i, kind: "datatable" },
  { pattern: /\bkey figures?\b|\bstats?\b/i, kind: "stats" },
  { pattern: /\bbars?\b|\bcolumns?\b/i, kind: "bar" },
];

const TITLE_PATTERN = /\btitle\b[^"“'‘]*["“'‘]([^"”'’]+)["”'’]/i;
const SHORTER_PATTERN = /\bshort(er|en)?\b|\bconcise\b|\bbrief(er)?\b|\btrim\b|\bcut\b/i;

/** The first sentence of a text, or the whole text when it has one sentence. */
function firstSentence(text: string): string {
  const match = text.match(/^[\s\S]*?[.!?](\s|$)/);
  return (match ? match[0] : text).trim();
}

function shorterContent(content: WidgetContent): WidgetContent | null {
  if (content.kind === "text") {
    const cut = firstSentence(content.body);
    return cut && cut !== content.body.trim() ? { kind: "text", body: cut } : null;
  }
  if (content.kind === "richtext") {
    // Keeps the first two sections, each cut to its first sentence (lists keep their first item).
    const blocks = content.blocks.slice(0, 2).map((block) => ({
      ...block,
      text: block.type === "bullets" || block.type === "numbered" ? block.text.split("\n")[0] : firstSentence(block.text),
    }));
    const changed = JSON.stringify(blocks) !== JSON.stringify(content.blocks);
    return changed ? { kind: "richtext", blocks: blocks.length > 0 ? blocks : [createBlock("paragraph")] } : null;
  }
  return null;
}

/** A simulated proposal for one widget. `id` and `now` are passed in, so the result is pure. */
export function simulateProposal(
  widget: WidgetModel,
  instruction: string,
  id: string,
  now: string
): WidgetProposal {
  const before = snapshotOf(widget);
  const proposed: WidgetSnapshot = { ...before };
  const changes: ProposalChange[] = [];

  if (isVisualKind(widget.content.kind)) {
    const word = VISUAL_WORDS.find((entry) => entry.pattern.test(instruction) && entry.kind !== widget.content.kind);
    const content = word ? switchVisualContent(widget.content, word.kind) : null;
    if (word && content) {
      proposed.content = content;
      changes.push({ type: "visual", kind: word.kind });
    }
  }

  const title = instruction.match(TITLE_PATTERN)?.[1]?.trim();
  if (title && title !== widget.title) {
    proposed.title = title;
    changes.push({ type: "title" });
  }

  if (SHORTER_PATTERN.test(instruction)) {
    const content = shorterContent(proposed.content);
    if (content) {
      proposed.content = content;
      changes.push({ type: "shorter" });
    }
  }

  if (changes.length === 0) changes.push({ type: "noted" });

  return {
    id,
    widgetId: widget.id,
    instruction: instruction.trim(),
    status: "pending",
    before,
    proposed,
    changes,
    createdAt: now,
    decidedAt: null,
  };
}
