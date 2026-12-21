import { SpellCheck2 } from "lucide-react";

import { changedWords } from "@/development-dataworkbench/domain/changed-words";
import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";

import type { Correction, TypedField } from "./use-correction";

const c = messages.guidedFlow.correction;

// Presentational (R-27). What the AI model corrected in a typed answer, word by word, with a way back to
// the person's own words (owner request 2026-12-21). A polite status (R-19).
export function CorrectionNote({ corrections, onUndo }: { corrections: readonly Correction[]; onUndo: (field: TypedField) => void }) {
  return (
    <div role="status" className="flex flex-col gap-2 empty:hidden">
      {corrections.map(({ field, before, after }) => (
        <div key={field} className="flex min-w-0 items-start gap-3 rounded-[6px] border border-line bg-tint-hover px-3 py-2">
          <SpellCheck2 aria-hidden className="mt-0.5 size-4 shrink-0 text-chosen" />
          <p className="min-w-0 flex-1 text-[0.8125rem] leading-5 break-words text-ink">
            <span className="font-semibold text-ink-heading">{c.title(c.fields[field])}</span>{" "}
            {changedWords(before, after).map((change, at) => (
              <span key={at}>
                {at > 0 ? ", " : ""}
                <del className="text-ink-muted">{change.from}</del> <span aria-hidden>→</span> <ins className="font-medium no-underline">{change.to}</ins>
              </span>
            ))}
          </p>
          <Button type="button" variant="ghost" size="xs" className="shrink-0 pointer-coarse:min-h-11" onClick={() => onUndo(field)}>
            {c.undo}
          </Button>
        </div>
      ))}
    </div>
  );
}
