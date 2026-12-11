import { Check } from "lucide-react";
import { cn } from "cn";

import { messages } from "@/atlas/platform/messages";

const m = messages.journey;

// The journey tracker: four numbered steps joined by a line, each named underneath (WHO, WHERE,
// LENS, VIEW). Done steps show a tick, the current one a ring and a bold name, and each says its
// number, name and state to screen readers (aria-current and hidden text), so it is never colour
// alone (R-20). A fixed 4rem column per step keeps the names centred without bending the lines.
// The guided report's flow passes its own step names and label.
export function StepTracker({
  step,
  names = m.stepNames,
  label = m.trackerLabel,
}: {
  step: number;
  names?: readonly string[];
  label?: string;
}) {
  const total = names.length;
  return (
    <nav aria-label={label} className="flex w-full justify-center">
      <ol className="flex w-full max-w-lg items-start">
        {names.map((name, index) => {
          const n = index + 1;
          const done = n < step;
          const current = n === step;
          return (
            <li
              key={name}
              className={cn("flex items-start", n < total && "flex-1")}
            >
              <span
                aria-current={current ? "step" : undefined}
                className="flex w-16 shrink-0 flex-col items-center gap-2"
              >
                <span
                  aria-hidden
                  className={cn(
                    "grid size-9 place-items-center rounded-full text-sm font-bold transition-colors",
                    done && "bg-splash text-navy",
                    current &&
                      "bg-white text-navy ring-2 ring-splash ring-offset-2 ring-offset-navy",
                    !done && !current && "text-white ring-1 ring-white/50",
                  )}
                >
                  {done ? <Check className="size-4" strokeWidth={3} /> : n}
                </span>
                <span
                  aria-hidden
                  className={cn(
                    "text-xs tracking-[0.12em] uppercase",
                    current
                      ? "font-extrabold text-white"
                      : "font-semibold text-white/75",
                    done && "text-splash",
                  )}
                >
                  {name}
                </span>
                <span className="sr-only">
                  {`${done ? m.stepDone(n) : current ? m.stepCurrent(n) : m.stepNumber(n)}: ${name}`}
                </span>
              </span>
              {n < total ? (
                <span
                  aria-hidden
                  className={cn(
                    "mt-[17px] h-0.5 flex-1 rounded-full",
                    done ? "bg-splash" : "bg-white/25",
                  )}
                />
              ) : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
