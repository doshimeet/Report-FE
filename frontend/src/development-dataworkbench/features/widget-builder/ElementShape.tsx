import { cn } from "cn";

import type { ElementKind } from "@/development-dataworkbench/domain/widget-structure";
import { KindOutline } from "@/development-dataworkbench/features/widget-shell/WidgetProposedBody";

const BAR = "block rounded-full bg-line-strong/20";

// Presentational (R-27). An element at its real size and in its real form, with nothing in it yet: a text
// is lines of a paragraph, a stats card its tiles, a chart its axes (owner request 2026-12-21). It never
// shows a value (R-09), and is decorative: the words beside it say what it is (R-20).
export function ElementShape({ type: kind, busy = false, className }: { type: ElementKind; busy?: boolean; className?: string }) {
  const pulse = busy && "motion-safe:animate-pulse";
  if (kind === "text")
    return (
      <div aria-hidden className={cn("flex flex-col gap-2.5 py-1", pulse)}>
        {["w-full", "w-[96%]", "w-full", "w-3/5"].map((width, at) => (
          <span key={at} className={cn(BAR, "h-2", width)} />
        ))}
      </div>
    );
  if (kind === "stat" || kind === "stats")
    return (
      <div aria-hidden className={cn("flex gap-2.5", pulse)}>
        {(kind === "stat" ? [0] : [0, 1, 2]).map((at) => (
          <span key={at} className="flex flex-1 flex-col gap-3 rounded-[var(--widget-radius-inner)] bg-tint p-2.5">
            <span className={cn(BAR, "h-2 w-3/5")} />
            <span className={cn(BAR, "h-5 w-2/5 rounded-md")} />
          </span>
        ))}
      </div>
    );
  return (
    <div aria-hidden className={cn("grid min-w-0 place-items-center", pulse, className)}>
      <KindOutline type={kind} className="h-full max-h-full w-full" />
    </div>
  );
}
