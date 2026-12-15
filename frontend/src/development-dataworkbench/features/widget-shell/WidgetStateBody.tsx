import { CircleAlert, Clock, Loader, PenLine } from "lucide-react";
import { cn } from "cn";

import type { RunStage } from "@/development-dataworkbench/domain/generation";
import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

// A skeleton bar. Decorative (aria-hidden). The shimmer is `motion-safe:animate-pulse`, so it does
// not run when the user prefers reduced motion; the bars then stay still and the text carries the
// state (R-20, WCAG 2.3.3). PROPOSED values (R-35): bar height 12px, 8px radius from design.md.
function Bar({ className }: { className?: string }) {
  return <div className={cn("h-3 rounded-sm bg-surface-2 motion-safe:animate-pulse", className)} />;
}

// Presentational (R-27). What a widget shows in place of its content while it is generated: waiting,
// loading, writing, or failed. Each state has a word and an icon, never colour alone (R-20). A failed
// widget shows its reason and a Retry, never placeholder or stale data (R-09). The reason text is a
// catalogue string; real reasons will be codes mapped to text (R-33, open question).
export function WidgetStateBody({
  stage,
  title,
  claimCount,
  reason,
  onRetry,
}: {
  stage: Exclude<RunStage, "done">;
  title: string;
  claimCount: number;
  /** Why it failed, in place of the default text. */
  reason?: string;
  onRetry?: () => void;
}) {
  if (stage === "failed") {
    return (
      <div className="flex h-full flex-col justify-center gap-3 rounded-[var(--widget-radius-inner)] border border-error-icon bg-error-bg p-4">
        <p className="flex items-start gap-2 text-base font-semibold text-error">
          <CircleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
          <span>
            {messages.generation.stage.failed}. {reason ?? messages.generation.failedBody}
          </span>
        </p>
        {onRetry ? (
          <div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label={messages.generation.retryLabel(title)}
              onClick={onRetry}
              className={`nodrag ${FOCUS}`}
            >
              {messages.generation.retry}
            </Button>
          </div>
        ) : null}
      </div>
    );
  }

  const Icon = stage === "queued" ? Clock : stage === "writing" ? PenLine : Loader;
  const text =
    stage === "queued"
      ? messages.generation.stage.queued
      : stage === "writing"
        ? messages.generation.writingFrom(claimCount)
        : messages.generation.loadingBody;

  return (
    <div className="flex h-full flex-col gap-2.5 rounded-[var(--widget-radius-inner)] border border-line bg-tint-hover p-2">
      <p className="flex items-center gap-2 text-base font-semibold text-info">
        <Icon
          aria-hidden
          className={cn("size-5 shrink-0", stage === "loading" && "motion-safe:animate-spin")}
        />
        <span>
          {text}
        </span>
      </p>
      {stage !== "queued" ? (
        <div aria-hidden className="flex flex-col gap-2">
          <Bar className="w-5/6" />
          <Bar className="w-full" />
          <Bar className="w-2/3" />
          {stage === "writing" ? <Bar className="w-3/4" /> : null}
        </div>
      ) : null}
    </div>
  );
}
