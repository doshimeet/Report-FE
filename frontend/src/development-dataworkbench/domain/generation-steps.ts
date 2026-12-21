// Pure TypeScript: no React, no strings (R-28).
//
// The steps the API really took to make a report or a reply (owner request 2026-12-21), put in the order a
// person follows them. Nothing here invents a step: a phase with none stays out of view once it has passed.

import type { ApiStep } from "@/development-dataworkbench/services";

export const PHASES = ["read", "plan", "data", "build", "write", "check"] as const;
export type PhaseId = (typeof PHASES)[number];

const PHASE_OF: Record<ApiStep["kind"], PhaseId> = {
  understand: "read",
  plan: "plan",
  source: "data",
  build: "build",
  write: "write",
  check: "check",
};

export interface Phase {
  id: PhaseId;
  state: "waiting" | "running" | "done";
  steps: ApiStep[];
}

/** The phases of a report on its way, from the steps so far. Fetching, building and writing go on side by
 *  side, widget by widget, so they end together, when the check starts. */
export function phasesOf(steps: readonly ApiStep[]): Phase[] {
  const held = PHASES.map((id) => ({ id, steps: steps.filter((step) => PHASE_OF[step.kind] === id) }));
  const checking = held[5].steps.length > 0;
  const making = held[3].steps.length > 0 || held[4].steps.length > 0;
  const planned = held[1].steps.length > 0;
  return held
    .map(({ id, steps: own }): Phase => {
      const busy = own.some((step) => step.status === "running");
      const over =
        id === "read" ? planned || making || checking : id === "plan" ? !busy && (making || checking || own.length > 0) : id === "check" ? !busy && own.length > 0 : checking;
      const started = own.length > 0;
      return { id, steps: own, state: over ? "done" : started ? (busy || id !== "read" ? "running" : "done") : "waiting" };
    })
    .filter((phase) => phase.state !== "done" || phase.steps.length > 0);
}

/** The newest step still running, or else the newest one. */
export const currentStep = (steps: readonly ApiStep[]): ApiStep | null =>
  steps.findLast((step) => step.status === "running") ?? steps.at(-1) ?? null;
