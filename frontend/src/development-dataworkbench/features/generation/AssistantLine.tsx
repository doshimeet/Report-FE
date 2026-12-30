import { useEffect, useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "cn";

import { currentStep } from "@/development-dataworkbench/domain/generation-steps";
import { messages } from "@/development-dataworkbench/platform/messages";
import type { ApiStep } from "@/development-dataworkbench/services";

import { Robot } from "./Robot";
import { StepLog } from "./StepLog";
import styles from "./robot.module.css";

const a = messages.live.assistant;
/** How long each word stays. PROPOSED (R-35). */
const WORD_MS = 2200;

/** The words for the step at hand, one after another. */
function useWord(steps: readonly ApiStep[], working: boolean): string {
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (!working) return;
    const timer = setInterval(() => setTurn((now) => now + 1), WORD_MS);
    return () => clearInterval(timer);
  }, [working]);
  const words = a.words[currentStep(steps)?.type ?? "understand"];
  return words[turn % words.length];
}

// Presentational (R-27). Who replies and what it is doing (owner request 2026-12-22): the robot, a word for
// the step at hand, and a button that opens the steps. Closed until asked for, while it works and after.
// The changing words are for the eye; a screen reader hears one sentence, and the end from the reply (R-19).
export function AssistantLine({
  name,
  steps,
  working,
  aside,
  model,
}: {
  name: string;
  steps: readonly ApiStep[];
  working: boolean;
  /** Beside the name of a finished reply: when it was given. */
  aside?: string;
  /** Which model wrote the reply, or why none did. */
  model?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const word = useWord(steps, working);
  const calls = steps.filter((step) => step.type === "source").length;
  const has = steps.length > 0 || Boolean(model);
  return (
    <div className="min-w-0">
      <div className="flex min-h-8 items-center gap-2">
        <Robot working={working} className={working ? "size-9" : "size-6"} />
        <p className="flex min-w-0 flex-wrap items-baseline gap-x-2 text-sm">
          <span className={cn("font-semibold", working ? "sr-only" : "text-ink-heading")}>{name}</span>
          {working ? (
            <>
              <span className="sr-only">{a.working}</span>
              <span aria-hidden className="inline-flex items-baseline gap-1.5 font-semibold text-ink-heading">
                <span key={word} className={cn("inline-block", styles.word)}>{word}</span>
                <span className="flex gap-0.5">
                  {[0, 1, 2].map((dot) => (
                    <span key={dot} className={cn("size-1 rounded-full bg-chosen", styles.dot)} />
                  ))}
                </span>
              </span>
            </>
          ) : aside ? (
            <span className="text-xs text-ink-muted">{aside}</span>
          ) : null}
        </p>
        {has ? (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={open ? id : undefined}
            aria-label={a.steps}
            title={open ? a.hide : a.show}
            className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-button text-ink-muted hover:bg-tint hover:text-ink-heading focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid pointer-coarse:size-11"
            onClick={() => setOpen(!open)}
          >
            <ChevronDown aria-hidden className={cn("size-4 transition-transform motion-reduce:transition-none", open && "rotate-180")} />
          </button>
        ) : null}
      </div>
      {has && open ? (
        <div id={id} className="mt-1.5 rounded-[6px] border border-line px-3 py-2">
          {steps.length > 0 ? <p className="text-xs font-semibold text-ink-heading">{messages.live.steps.summary(steps.length, calls)}</p> : null}
          {steps.length > 0 ? <StepLog steps={steps} className="mt-1" /> : null}
          {model ? <p className={cn("text-xs leading-5 text-ink-muted", steps.length > 0 && "mt-1.5 border-t border-line pt-1.5")}>{model}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
