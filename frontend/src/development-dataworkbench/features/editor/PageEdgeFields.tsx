import { useId } from "react";
import { RotateCcw } from "lucide-react";

import { EDGE_MAX_LETTERS, EDGE_SLOTS, type EdgeSlot, type ResolvedEdges } from "@/development-dataworkbench/domain/page-edges";
import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";

import { PROP_FIELD, PropRow } from "./property-ui";

const m = messages.pageEdges;

// Presentational (R-27). The header and footer in the properties of a page: the keyboard way to what a press on the
// page does (R-21). A field that has the focus opens the format bar for its text.
export function PageEdgeFields({
  edges,
  changed,
  onPick,
  onText,
  onReset,
}: {
  edges: ResolvedEdges;
  /** Something was changed, so there is something to put back. */
  changed: boolean;
  onPick: (slot: EdgeSlot) => void;
  onText: (slot: EdgeSlot, text: string) => void;
  onReset: () => void;
}) {
  const id = useId();
  return (
    <section aria-labelledby={`${id}-title`} className="grid gap-2">
      <div className="flex min-h-7 items-center justify-between gap-2">
        <h3 id={`${id}-title`} className="text-sm font-semibold text-ink-heading">
          {m.title}
        </h3>
        {changed ? (
          <Button type="button" variant="ghost" size="sm" onClick={onReset} className="h-7 gap-1 px-2 text-xs">
            <RotateCcw aria-hidden className="size-3.5" />
            {m.reset}
          </Button>
        ) : null}
      </div>
      {EDGE_SLOTS.map((slot) => (
        <PropRow key={slot} label={m.slots[slot]} htmlFor={`${id}-${slot}`}>
          <input
            id={`${id}-${slot}`}
            type="text"
            autoComplete="off"
            data-edge-slot={slot}
            maxLength={EDGE_MAX_LETTERS}
            value={edges[slot].text}
            aria-describedby={`${id}-hint`}
            onFocus={() => onPick(slot)}
            onChange={(event) => onText(slot, event.target.value)}
            className={PROP_FIELD}
          />
        </PropRow>
      ))}
      <p id={`${id}-hint`} className="text-[0.8125rem] text-ink-muted">
        {m.hint}
      </p>
    </section>
  );
}
