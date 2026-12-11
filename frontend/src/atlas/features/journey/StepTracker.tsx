import { Check } from "lucide-react";
import { cn } from "cn";

import { messages } from "@/atlas/platform/messages";

const m = messages.journey;

// The journey tracker: four numbered steps joined by a line, each named underneath (WHO, WHERE,
// LENS, VIEW). Done steps show a tick, the current one a ring and a bold name, and each says its
// number, name and state to screen readers (aria-current and hidden text), so it is never colour
// alone (R-20). A fixed 4rem column per step keeps the names centred without bending the lines.
// The guided report's flow passes its own step names and label. `tone` is the band it sits on:
// "dark" (navy, the default) or "light" (the home page's white section, design refresh 2026-12-11;
// primary on white 10.3:1, ink-muted 6.4:1).
export function StepTracker({
  step,
  names = m.stepNames,
  label = m.trackerLabel,
  tone = "dark",
}: {
  step: number;
  names?: readonly string[];
  label?: string;
  tone?: "dark" | "light";
}) {
  const total = names.length;
  const light = tone === "light";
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
                    done && (light ? "bg-primary text-primary-foreground" : "bg-splash text-navy"),
                    current &&
                      (light
                        ? "bg-card text-primary ring-2 ring-primary ring-offset-2 ring-offset-card"
                        : "bg-white text-navy ring-2 ring-splash ring-offset-2 ring-offset-navy"),
                    !done && !current && (light ? "text-ink-muted ring-1 ring-line-strong" : "text-white ring-1 ring-white/50"),
                  )}
                >
                  {done ? <Check className="size-4" strokeWidth={3} /> : n}
                </span>
                <span
                  aria-hidden
                  className={cn(
                    "text-xs tracking-[0.12em] uppercase",
                    current
                      ? cn("font-extrabold", light ? "text-ink-heading" : "text-white")
                      : cn("font-semibold", light ? "text-ink-muted" : "text-white/75"),
                    done && (light ? "text-primary" : "text-splash"),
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
                    done ? (light ? "bg-primary" : "bg-splash") : light ? "bg-line" : "bg-white/25",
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
