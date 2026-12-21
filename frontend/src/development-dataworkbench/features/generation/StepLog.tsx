import { useEffect, useRef } from "react";
import { Check, CircleDashed, X } from "lucide-react";
import { cn } from "cn";

import { resultOf, stepWords, tookOf } from "@/development-dataworkbench/live/step-words";
import { messages } from "@/development-dataworkbench/platform/messages";
import type { ApiStep } from "@/development-dataworkbench/services";

const s = messages.live.steps;

export function StepMark({ status }: { status: "running" | "done" | "failed" }) {
  const Icon = status === "running" ? CircleDashed : status === "done" ? Check : X;
  return (
    <Icon
      aria-hidden
      className={cn(
        "size-3.5 shrink-0",
        status === "running" ? "text-chosen motion-safe:animate-spin motion-safe:[animation-duration:2.4s]" : status === "done" ? "text-success" : "text-error"
      )}
    />
  );
}

// Presentational (R-27). Every step the API took, one line each, newest last: the calls to Data360 with what
// came back, and what was made of it. The list follows its newest line. Each state is said in words for a
// screen reader (R-20); the reply's own status announces the end, not each line (R-19).
export function StepLog({ steps, className }: { steps: readonly ApiStep[]; className?: string }) {
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [steps.length]);
  return (
    <ol ref={list} aria-label={s.logLabel} tabIndex={0} className={cn("flex max-h-72 flex-col overflow-y-auto overscroll-contain rounded-[6px] outline-none focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid", className)}>
      {steps.map((step, at) => {
        const { action, subject } = stepWords(step);
        const result = [resultOf(step), tookOf(step)].filter(Boolean).join(", ");
        return (
          <li key={at} className="grid grid-cols-[0.875rem_minmax(0,1fr)_auto] items-start gap-x-2.5 py-1 text-xs leading-5">
            <span className="flex h-5 items-center">
              <StepMark status={step.status} />
            </span>
            <span className="min-w-0 break-words text-ink-muted">
              <span className={step.status === "running" ? "font-medium text-ink-heading" : "text-ink"}>{action}</span>
              {subject ? <span className="block truncate" title={subject}>{subject}</span> : null}
              <span className="sr-only">{s.status[step.status]}</span>
            </span>
            <span className="shrink-0 text-ink-muted tabular-nums">{result}</span>
          </li>
        );
      })}
    </ol>
  );
}
