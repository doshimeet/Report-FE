import { ChevronRight } from "lucide-react";

import { messages } from "@/development-dataworkbench/platform/messages";
import type { ApiStep } from "@/development-dataworkbench/services";

import { StepLog } from "./StepLog";

const s = messages.live.steps;

// Presentational (R-27). How a finished reply or report was made: one line, opened for every step.
export function StepSummary({ steps }: { steps: readonly ApiStep[] }) {
  const calls = steps.filter((step) => step.kind === "source").length;
  return (
    <details className="group rounded-[6px] border border-line">
      <summary className="flex min-h-8 cursor-pointer list-none items-center gap-2 rounded-[6px] px-2.5 text-xs text-ink-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid pointer-coarse:min-h-11 [&::-webkit-details-marker]:hidden">
        <ChevronRight aria-hidden className="size-3.5 shrink-0 transition-transform group-open:rotate-90 rtl:rotate-180" />
        {s.summary(steps.length, calls)}
      </summary>
      <StepLog steps={steps} className="border-t border-line px-2.5 py-1.5" />
    </details>
  );
}
