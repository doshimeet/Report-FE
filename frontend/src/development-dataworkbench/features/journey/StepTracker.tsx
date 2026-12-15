import { cn } from "cn";

import { messages } from "@/development-dataworkbench/platform/messages";

const m = messages.journey;

// The journey tracker: four numbered steps joined by a line, each named underneath (WHO, WHERE,
// LENS, VIEW). Done steps are filled, the current one has a ring and a bold name, and each says its
// number, name and state to screen readers (aria-current and hidden text), so it is never colour
// alone (R-20). A fixed column per step (4rem; narrower on a phone when there are more than four) keeps the names centred without bending the lines.
// With `onStep`, the steps already done are buttons that go back to them (owner request 2026-12-12).
// The guided report's flow passes its own step names and label. `tone` is the band it sits on:
// "dark" (navy, the default) or "light" (the home page's white section, design refresh 2026-12-11;
// primary on white 10.3:1, ink-muted 6.4:1).
export function StepTracker({
  step,
  names = m.stepNames,
  label = m.trackerLabel,
  tone = "dark",
  onStep,
}: {
  step: number;
  names?: readonly string[];
  label?: string;
  tone?: "dark" | "light";
  /** Goes back to a done step (its number, from 1). */
  onStep?: (step: number) => void;
}) {
  const total = names.length;
  const light = tone === "light";
  const long = total > 4;
  return (
    <nav aria-label={label} className="flex w-full justify-center">
      <ol className={cn("flex w-full items-start", long ? "max-w-2xl" : "max-w-lg")}>
        {names.map((name, index) => {
          const n = index + 1;
          const done = n < step;
          const current = n === step;
          const Step = done && onStep ? "button" : "span";
          return (
            <li
              key={name}
              className={cn("flex items-start", n < total && "flex-1")}
            >
              <Step
                {...(Step === "button" ? { type: "button" as const, onClick: () => onStep?.(n) } : {})}
                aria-current={current ? "step" : undefined}
                className={cn(
                  "flex shrink-0 flex-col items-center gap-2",
                  long ? "w-10 sm:w-20" : "w-16",
                  Step === "button" &&
                    "cursor-pointer rounded-lg hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-solid",
                  Step === "button" && (light ? "text-primary focus-visible:outline-ring" : "text-splash focus-visible:outline-white"),
                )}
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
                  {n}
                </span>
                <span
                  aria-hidden
                  className={cn(
                    "text-xs tracking-[0.12em] uppercase",
                    // On a phone a long tracker names only the current step; the rest are read out.
                    long && "whitespace-nowrap",
                    long && !current && "max-sm:hidden",
                    current
                      ? cn("font-extrabold", light ? "text-ink-heading" : "text-white")
                      : cn("font-semibold", light ? "text-ink-muted" : "text-white/75"),
                    done && (light ? "text-primary" : "text-splash"),
                  )}
                >
                  {name}
                </span>
                <span className="sr-only">
                  {`${done ? (onStep ? m.stepReturn(n) : m.stepDone(n)) : current ? m.stepCurrent(n) : m.stepNumber(n)}: ${name}`}
                </span>
              </Step>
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
