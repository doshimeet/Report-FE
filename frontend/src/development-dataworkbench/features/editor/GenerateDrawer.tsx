import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";

import { messages } from "@/development-dataworkbench/platform/messages";

// Presentational (R-27). The Generate drawer: a card that opens just above the Generate button in the
// dock, anchored to its right edge. A header (title, the version pill once there is a version, and a
// collapse button) over the body. The body scrolls inside the drawer when it is taller than the space
// above the dock. PROPOSED size (R-35): 350px wide.
export function GenerateDrawer({
  id,
  version,
  onCollapse,
  children,
}: {
  id: string;
  /** The finalised version number, or null before the first one. */
  version: number | null;
  onCollapse: () => void;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-label={messages.flow.cardTitle}
      className="absolute right-0 bottom-full mb-3 flex max-h-[calc(100dvh-14rem)] w-[min(22rem,calc(100vw-2rem))] flex-col rounded-2xl border border-border bg-card/95 p-4 shadow-[0_20px_50px_rgba(15,23,42,0.16)] backdrop-blur-xl"
    >
      <header className="mb-3 flex shrink-0 items-center justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-bold tracking-tight text-ink-heading">{messages.flow.cardTitle}</h2>
          {version !== null ? (
            <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-[10px] font-semibold text-ink-muted">
              {messages.finalise.versionPill(version)}
            </span>
          ) : null}
        </div>
        <button
          type="button"
          aria-label={messages.flow.minimize}
          title={messages.flow.minimize}
          onClick={onCollapse}
          className="grid size-7 place-items-center rounded-button border border-border bg-muted text-ink-muted transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <ChevronDown aria-hidden className="size-4" />
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    </section>
  );
}
