// The steps of the API in words (R-23: every text is in the catalogue).

import { messages } from "@/development-dataworkbench/platform/messages";
import type { ApiStep } from "@/development-dataworkbench/services";

const s = messages.live.steps;
const tools: Partial<Record<string, string>> = s.tools;

/** What a step does, and what it is about. */
export function stepWords(step: ApiStep): { action: string; subject: string } {
  const action =
    step.kind === "source" ? ((step.tool && tools[step.tool]) || s.call) : step.kind === "write" ? s.write[step.by ?? "rules"] : s.kinds[step.kind];
  return { action, subject: step.subject ?? "" };
}

/** What came of it: "10 values", or why it is not there. Empty while it runs. */
export function resultOf(step: ApiStep): string {
  if (step.status === "running") return "";
  if (step.status === "failed") return s.failed;
  if (step.count === null || step.kind === "understand") return "";
  if (step.kind === "plan" || (step.kind === "build" && step.subject === null)) return s.widgets(step.count);
  if (step.tool === "data360_get_data" || step.kind === "build" || step.kind === "write" || step.kind === "check") return s.values(step.count);
  return step.kind === "source" && step.count !== 1 ? s.matches(step.count) : "";
}

export const tookOf = (step: ApiStep): string => (step.ms === null || step.ms < 100 ? "" : s.took(step.ms / 1000));
