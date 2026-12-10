import { Check } from "lucide-react";
import { cn } from "cn";

import { messages } from "@/atlas/platform/messages";

const m = messages.journey;

// The journey tracker: four numbered steps joined by a line, with "Step n of 4" under it. Done steps
// show a tick, the current one a navy ring and bold number, and each says its state to screen
// readers (aria-current, and the label), so it is never colour alone (R-20).
export function StepTracker({ step, total }: { step: number; total: number }) {
  const steps = Array.from({ length: total }, (_, i) => i + 1);
  return (
    <nav
      aria-label={m.trackerLabel}
      className="flex w-full flex-col items-center gap-2"
    >
      <ol className="flex w-full max-w-md items-center">
        {steps.map((n) => {
          const done = n < step;
          const current = n === step;
          return (
            <li
              key={n}
              className={cn("flex items-center", n < total && "flex-1")}
            >
              <span
                aria-current={current ? "step" : undefined}
                className={cn(
                  "grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold transition-colors",
                  done && "bg-splash text-navy",
                  current &&
                    "bg-white text-navy ring-2 ring-splash ring-offset-2 ring-offset-navy",
                  !done &&
                    !current &&
                    "text-white ring-1 ring-white/50",
                )}
              >
                {done ? (
                  <Check aria-hidden className="size-4" strokeWidth={3} />
                ) : (
                  <span aria-hidden>{n}</span>
                )}
                <span className="sr-only">
                  {done
                    ? m.stepDone(n)
                    : current
                      ? m.stepCurrent(n)
                      : m.stepNumber(n)}
                </span>
              </span>
              {n < total ? (
                <span
                  aria-hidden
                  className={cn(
                    "mx-2 h-0.5 flex-1 rounded-full",
                    done ? "bg-splash" : "bg-white/25",
                  )}
                />
              ) : null}
            </li>
          );
        })}
      </ol>
      <p className="text-xs font-semibold tracking-[0.08em] text-white/80 uppercase">
        {m.stepOf(step, total)}
      </p>
    </nav>
  );
}
