import { useEffect, useRef, type CSSProperties } from "react";
import { Plus } from "lucide-react";
import { cn } from "cn";

import { PAGE_HEADER_HEIGHT, PAGE_PADDING } from "@/development-dataworkbench/domain/layout";
import {
  EDGE_MAX_LETTERS,
  EDGE_PLACES,
  EDGE_SHARES,
  edgeText,
  edgeWords,
  edgeZones,
  type EdgePlace,
  type EdgeSlot,
  type ResolvedEdge,
  type ResolvedEdges,
} from "@/development-dataworkbench/domain/page-edges";
import { messages } from "@/development-dataworkbench/platform/messages";
import { sectionTextClass, sectionTextStyle } from "@/development-dataworkbench/features/widget-shell/section-style";

const m = messages.pageEdges;

const PLACES: Record<EdgePlace, { style: CSSProperties; className: string }> = {
  // In the page's top padding and header band.
  header: {
    style: { insetBlockStart: PAGE_PADDING / 2, insetInline: PAGE_PADDING, blockSize: PAGE_HEADER_HEIGHT },
    className: "border-b-2 border-navy dark:border-line-strong",
  },
  // In the page's bottom padding, below the widgets.
  footer: {
    style: { insetBlockEnd: 6, insetInline: PAGE_PADDING, blockSize: PAGE_PADDING - 8 },
    className: "border-t border-border",
  },
};

/** What makes the texts editable, on the canvas only. */
export interface EdgeEditing {
  /** The text being typed on this page. */
  typing: EdgeSlot | null;
  onPick: (slot: EdgeSlot) => void;
  onText: (slot: EdgeSlot, text: string) => void;
  onDone: () => void;
}

// Presentational (R-27). The header or the footer of a page: the same on the canvas, in Preview and in the print copy
// the downloads are made from. On the canvas a press on a text starts typing in place, with the format bar over the canvas; the
// keyboard way is the fields in the properties of a page (PageEdgeFields), since the page frame itself is a pointer
// path only (see PageSheet).
export function PageEdge({
  place,
  edges,
  page,
  pages,
  editing,
}: {
  place: EdgePlace;
  edges: ResolvedEdges;
  page: number;
  pages: number;
  editing?: EdgeEditing;
}) {
  const typing = editing?.typing && EDGE_PLACES[place].includes(editing.typing) ? editing.typing : null;
  // The text being typed keeps its place while it is empty.
  const shown = EDGE_PLACES[place].filter((slot) => slot === typing || edgeText(edges[slot]) !== "");
  const zones = typing
    ? shown.map((slot, at) => ({ slot, edge: edges[slot], from: shown.length === 2 && at === 1 ? EDGE_SHARES[place][0] : 0, to: shown.length === 2 && at === 0 ? EDGE_SHARES[place][0] : 1 }))
    : edgeZones(place, edges);
  const empty = editing ? EDGE_PLACES[place].filter((slot) => !shown.includes(slot)) : [];
  return (
    <div data-page-edge={place} style={PLACES[place].style} className={cn("group/edge absolute flex items-center", PLACES[place].className)}>
      {zones.map(({ slot, edge, from, to }) => (
        <div key={slot} style={{ inlineSize: `${(to - from) * 100}%` }} className={cn("flex min-w-0 items-center", from > 0 && "ps-3", to < 1 && "pe-3")}>
          {editing && slot === typing ? (
            <EdgeInput slot={slot} edge={edge} onText={editing.onText} onDone={editing.onDone} />
          ) : editing ? (
            <button
              type="button"
              tabIndex={-1}
              data-edge-slot={slot}
              title={m.edit(m.slots[slot])}
              onClick={(event) => {
                event.stopPropagation();
                editing.onPick(slot);
              }}
              style={sectionTextStyle("source", edge.style)}
              className={cn(
                "nodrag nopan pointer-events-auto block w-full cursor-text truncate rounded-[3px] leading-tight hover:outline-1 hover:outline-offset-4 hover:outline-dashed hover:outline-primary/60",
                sectionTextClass(edge.style)
              )}
            >
              {edgeWords(edge, page, pages)}
            </button>
          ) : (
            <span style={sectionTextStyle("source", edge.style)} className={cn("block w-full truncate leading-tight", sectionTextClass(edge.style))}>
              {edgeWords(edge, page, pages)}
            </span>
          )}
        </div>
      ))}
      {empty.map((slot) => (
        <button
          key={slot}
          type="button"
          tabIndex={-1}
          data-edge-slot={slot}
          title={m.add(m.slots[slot])}
          onClick={(event) => {
            event.stopPropagation();
            editing?.onPick(slot);
          }}
          className={cn(
            "nodrag nopan pointer-events-auto absolute inset-y-0 my-auto inline-flex h-6 items-center gap-1 rounded-button bg-card px-1.5 text-xs font-medium text-ink-muted opacity-0 group-hover/edge:opacity-100 hover:bg-tint hover:text-ink-heading",
            slot.endsWith("Start") ? "start-0" : "end-0"
          )}
        >
          <Plus aria-hidden className="size-3" />
          {m.addText}
        </button>
      ))}
    </div>
  );
}

function EdgeInput({
  slot,
  edge,
  onText,
  onDone,
}: {
  slot: EdgeSlot;
  edge: ResolvedEdge;
  onText: (slot: EdgeSlot, text: string) => void;
  onDone: () => void;
}) {
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => field.current?.focus({ preventScroll: true }), []);
  return (
    <input
      ref={field}
      type="text"
      data-edge-slot={slot}
      aria-label={m.slots[slot]}
      placeholder={m.placeholder}
      maxLength={EDGE_MAX_LETTERS}
      value={edge.text}
      onChange={(event) => onText(slot, event.target.value)}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Enter" || event.key === "Escape") onDone();
      }}
      style={sectionTextStyle("source", edge.style)}
      className={cn(
        "nodrag nopan pointer-events-auto w-full min-w-0 rounded-[3px] bg-transparent leading-tight outline-2 outline-offset-4 outline-primary outline-dashed placeholder:text-ink-muted",
        sectionTextClass(edge.style)
      )}
    />
  );
}
