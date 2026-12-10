import { EyeOff } from "lucide-react";

import { messages } from "@/atlas/platform/messages";

const m = messages.readingView;

// Stands in for a chart, map or table in the At a glance view: the card and its title stay where they
// are, so the pages keep their layout, and one button brings the detail back (R-27: presentational).
export function GlanceNote({ onShowDepth }: { onShowDepth: () => void }) {
  return (
    <div className="flex h-full min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line-strong p-4 text-center">
      <EyeOff aria-hidden className="size-5 text-ink-muted" />
      <p className="text-sm text-ink-muted">{m.detailHidden}</p>
      <button
        type="button"
        onClick={onShowDepth}
        className="nodrag rounded-full px-3 py-1 text-sm font-semibold text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
      >
        {m.showDepth}
      </button>
    </div>
  );
}
