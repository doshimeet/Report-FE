import { Check } from "lucide-react";
import { cn } from "cn";

import { messages } from "@/development-dataworkbench/platform/messages";

import type { GuidedStep } from "./use-guided-flow";

const g = messages.guidedFlow;
const m = messages.journey;

export const GUIDED_CARD = "rounded-md border border-line bg-card shadow-[var(--widget-shadow)]";

/** One step as the progress card and the summary show it. */
export interface GuidedStepState {
  id: GuidedStep;
  name: string;
  state: "current" | "done" | "todo";
  /** It can be opened from here: it was reached before, and the steps before it are answered. */
  open: boolean;
  /** The step's answers in a few words, once it has been reached. */
  answer: string;
}

const spoken = (step: GuidedStepState, n: number) => {
  const state =
    step.state === "current" ? m.stepCurrent(n) : step.state === "done" ? (step.open ? m.stepReturn(n) : m.stepDone(n)) : m.stepNumber(n);
  return `${state}: ${step.name}`;
};

// Presentational (R-27). Where the person is (owner's reference, 2026-12-15): the step in words, a bar,
// and every step as a pill. A done step is green with a tick in place of its number, so it is not told
// by colour alone (R-20), and goes back to that step.
export function GuidedProgress({
  steps,
  index,
  onStep,
}: {
  steps: readonly GuidedStepState[];
  index: number;
  /** Opens a step (its number, from 1). */
  onStep: (step: number) => void;
}) {
  return (
    <nav aria-label={g.trackerLabel} className={`${GUIDED_CARD} flex flex-col gap-4 p-5 sm:p-6`}>
      <div className="flex flex-col gap-3">
        <p aria-hidden className="flex items-baseline justify-between gap-3">
          <span className="text-base font-semibold text-ink-heading">{g.stepTitle(index + 1, steps[index].name)}</span>
          <span className="text-sm text-ink-muted tabular-nums">{g.stepCount(index + 1, steps.length)}</span>
        </p>
        <span aria-hidden className="block h-1.5 overflow-hidden rounded-full bg-surface-2">
          <span
            className="block h-full rounded-full bg-chosen motion-safe:transition-[width] motion-safe:duration-300"
            style={{ width: `${((index + 1) / steps.length) * 100}%` }}
          />
        </span>
      </div>
      <ol className="flex flex-wrap gap-1.5">
        {steps.map((step, at) => {
          const n = at + 1;
          const opens = step.open && step.state !== "current";
          const Pill = opens ? "button" : "span";
          return (
            <li key={step.id}>
              <Pill
                {...(opens ? { type: "button" as const, onClick: () => onStep(n) } : {})}
                aria-current={step.state === "current" ? "step" : undefined}
                className={cn(
                  "inline-flex min-h-8 items-center gap-1.5 rounded-[6px] border px-3 text-[0.8125rem] pointer-coarse:min-h-11 transition-colors",
                  step.state === "current" && "border-chosen bg-chosen font-semibold text-white",
                  step.state === "done" && "border-success/30 bg-success-bg font-medium text-success",
                  step.state === "todo" && "border-line bg-card text-ink",
                  opens &&
                    "cursor-pointer hover:border-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
                )}
              >
                {step.state === "done" ? <Check aria-hidden className="size-3.5" /> : <span aria-hidden className="tabular-nums">{n}</span>}
                <span aria-hidden>{step.name}</span>
                <span className="sr-only">{spoken(step, n)}</span>
              </Pill>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

const RADIUS = 26;
const ROUND = 2 * Math.PI * RADIUS;

/** The share of the steps that is done, as a ring around the number. */
function Ring({ percent }: { percent: number }) {
  return (
    <span className="relative grid size-16 shrink-0 place-items-center">
      <svg aria-hidden viewBox="0 0 64 64" className="absolute inset-0 -rotate-90">
        <circle cx="32" cy="32" r={RADIUS} fill="none" strokeWidth="6" className="stroke-surface-2" />
        {percent > 0 ? (
          <circle
            cx="32"
            cy="32"
            r={RADIUS}
            fill="none"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={`${(percent / 100) * ROUND} ${ROUND}`}
            className="stroke-chosen motion-safe:transition-[stroke-dasharray] motion-safe:duration-300"
          />
        ) : null}
      </svg>
      <span className="text-sm font-semibold text-ink-heading tabular-nums">{percent}%</span>
    </span>
  );
}

// Presentational (R-27). The report so far, beside the questions on a wide screen: how much is done,
// the required answers still missing, and what was answered in each step. It only reads: the pills
// above the questions move between steps.
export function GuidedSummary({ steps, missing }: { steps: readonly GuidedStepState[]; missing: readonly string[] }) {
  const done = steps.filter((step) => step.state === "done").length;
  return (
    <aside aria-label={g.summaryLabel} className={`${GUIDED_CARD} flex flex-col gap-5 p-5 sm:p-6`}>
      <div className="flex items-center gap-4">
        <Ring percent={Math.round((done / steps.length) * 100)} />
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-ink-heading">{g.summaryTitle}</h2>
          <p className="text-sm text-ink-muted">{g.summaryDone(done, steps.length)}</p>
        </div>
      </div>
      {missing.length > 0 ? (
        <div className="rounded-xl bg-warning-bg px-4 py-3 text-sm text-warning">
          <p className="font-semibold">{g.stillNeeded}</p>
          <ul className="mt-1 list-disc ps-5">
            {missing.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {g.summaryGroups.map((group) => {
        const rows = steps.map((step, at) => ({ step, n: at + 1 })).filter(({ step }) => group.steps.includes(step.id));
        return (
          <section key={group.title} className="flex flex-col gap-1 border-t border-line pt-4">
            <h3 className="mb-1 text-sm font-semibold text-ink-heading">{group.title}</h3>
            <ol className="flex flex-col gap-0.5">
              {rows.map(({ step, n }) => (
                <li
                  key={step.id}
                  className={cn("flex items-start gap-3 rounded-lg px-2 py-2", step.state === "current" && "bg-tint")}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold tabular-nums",
                      step.state === "done" && "bg-success text-card",
                      step.state === "current" && "bg-chosen text-white",
                      step.state === "todo" && "bg-surface-2 text-ink-muted"
                    )}
                  >
                    {step.state === "done" ? <Check className="size-3.5" /> : n}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span aria-hidden className={cn("block text-sm leading-6 text-ink", step.state === "current" && "font-semibold")}>
                      {step.name}
                    </span>
                    <span className="sr-only">{spoken({ ...step, open: false }, n)}</span>
                    {step.answer ? (
                      <span className="line-clamp-2 text-xs leading-5 break-words text-ink-muted">{step.answer}</span>
                    ) : null}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        );
      })}
    </aside>
  );
}
