// Pure. A fingerprint of what a report is and what has been checked, used to tell whether a
// finalised version still matches the canvas.

import type { RunStage } from "@/development-dataworkbench/domain/generation";
import type { WidgetModel } from "@/development-dataworkbench/domain/widget";

export function reportSignature(
  widgets: readonly WidgetModel[],
  stages: Record<string, RunStage>
): string {
  const visible = widgets.filter((w) => !w.hidden);
  return JSON.stringify(visible.map((w) => [w.id, w.title, w.content, stages[w.id] === "done"]));
}
