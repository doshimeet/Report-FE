import { CircleDashed } from "lucide-react";

import type { WidgetKind } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";

// Presentational (R-27). What a proposed widget shows before any data is fetched: its place in the
// report and what it will hold, never a value (R-09, R-37). Text and an icon, not colour alone (R-20).
export function WidgetProposedBody({ kind }: { kind: WidgetKind }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line bg-tint-hover p-2 text-center">
      <CircleDashed aria-hidden className="size-6 text-ink-muted" />
      {/* One short line (owner request 2026-12-10). The kind stays for screen readers, and the
          footer's Proposed pill still marks the widget (R-37). */}
      <p className="text-sm font-medium text-ink-muted">
        <span className="sr-only">{messages.widget.proposedTitle(messages.kinds[kind].label)}. </span>
        {messages.widget.proposedEmpty}
      </p>
    </div>
  );
}
