import { Loader } from "lucide-react";

import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";

import type { DataCheckState } from "./use-data-check";

const d = messages.widgetBuilder.data;

// Presentational (R-27). What the source holds for the request, above the widgets suggested from it: how
// many values each indicator has, and which have none. Polite status (R-19), every state in words (R-20).
// Where the sizes are not known it says so, and shows no number (R-09).
export function DataFound({ state, onCheckAgain, onSkip }: { state: DataCheckState; onCheckAgain: () => void; onSkip: () => void }) {
  const shapes = state.status === "ready" ? state.check.shapes : [];
  const held = shapes.filter((shape) => shape.values > 0);
  const none = shapes.filter((shape) => shape.values === 0);
  return (
    <div role="status" className="rounded-sm border border-line bg-tint px-4 py-3 text-sm text-ink">
      {state.status === "checking" ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex min-w-0 flex-1 basis-64 items-center gap-2">
            <Loader aria-hidden className="size-4 shrink-0 text-info motion-safe:animate-spin" />
            {d.checking}
          </p>
          <Button type="button" variant="outline" size="sm" className="pointer-coarse:min-h-11" onClick={onSkip}>
            {d.skip}
          </Button>
        </div>
      ) : null}
      {state.status === "off" ? <p>{d.off}</p> : null}
      {state.status === "failed" || state.status === "skipped" ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="min-w-0 flex-1 basis-64">{state.status === "failed" ? d.failed(state.reason) : d.skipped}</p>
          <Button type="button" variant="outline" size="sm" className="pointer-coarse:min-h-11" onClick={onCheckAgain}>
            {d.again}
          </Button>
        </div>
      ) : null}
      {state.status === "ready" ? (
        <>
          <p className="font-semibold text-ink-heading">{held.length > 0 ? d.found : d.nothing}</p>
          <ul className="mt-1 flex flex-col gap-0.5">
            {held.map((shape) => (
              <li key={shape.indicator}>{d.size(shape.indicator, shape.values, shape.economies, shape.from, shape.to)}</li>
            ))}
            {none.map((shape) => (
              <li key={shape.indicator} className="text-warning">
                {d.none(shape.indicator)}
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
