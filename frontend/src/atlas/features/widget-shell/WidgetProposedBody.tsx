import { CircleDashed } from "lucide-react";

import type { WidgetKind } from "@/atlas/domain/widget";
import { messages } from "@/atlas/platform/messages";

// Presentational (R-27). What a proposed widget shows before any data is fetched: its place in the
// report and what it will hold, never a value (R-09, R-37). Text and an icon, not colour alone (R-20).
export function WidgetProposedBody({ kind }: { kind: WidgetKind }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line bg-tint-hover p-4 text-center">
      <CircleDashed aria-hidden className="size-6 text-ink-muted" />
      <p className="text-base font-semibold text-ink">{messages.widget.proposedTitle(messages.kinds[kind].label)}</p>
      <p className="text-sm text-ink-muted">{messages.widget.proposedBody}</p>
    </div>
  );
}
