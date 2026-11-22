import { useState } from "react";
import { Check, ChevronDown, ChevronUp, CircleAlert, Download, Lock, OctagonX, Play } from "lucide-react";

import type { RunCounts } from "@/atlas/domain/generation";
import { messages } from "@/atlas/platform/messages";
import { Button } from "@/components/ui/button";
import { formatUsd } from "@/atlas/domain/cost";
import type { FinalVersion } from "@/atlas/state/finalise-store";
import { cn } from "cn";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

const PROGRESS =
  "h-2 w-full [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:rounded-full [&::-webkit-progress-bar]:bg-surface-2 [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-primary";

// Presentational (R-27). The generate card, in the bottom-end cluster of the canvas (above the chat
// button), rendered only once there is a run or a version to show. The run itself starts from the
// Generate button in the dock. One card, in three parts, top to bottom:
//   1. the header (title, and a minimize button once there is more than the Generate button),
//   2. the run: the Generate button, then progress and any failure,
//   3. the version: Finalise, the finalised version with its checks, cost and Download, and the
//      kill switch at the very bottom.
// The visible progress line updates per widget but is not live; the polite live region changes only at
// the start and the end of a run (R-19). aria-disabled keeps focus on a button while it is inactive.
export function GeneratePanel({
  run,
  visibleText,
  failedNote,
  liveText,
  running,
  finalise,
}: {
  run: RunCounts;
  visibleText: string;
  failedNote: string;
  liveText: string;
  running: boolean;
  finalise: {
    version: FinalVersion | null;
    stale: boolean;
    canFinalise: boolean;
    onFinalise: () => void;
    exportReady: boolean;
    killed: boolean;
    onToggleKill: () => void;
    onDownload: () => void;
  };
}) {
  const { version, stale } = finalise;
  const [minimized, setMinimized] = useState(false);
  const hasMore = run.total > 0 || version !== null;
  const folded = minimized && hasMore;

  return (
    <section
      aria-label={messages.flow.cardTitle}
      className="flex max-h-[min(36rem,calc(100dvh-19rem))] w-72 max-w-full flex-col rounded-xl border border-border bg-card shadow-md"
    >
      {/* 1. Header */}
      <header className="flex shrink-0 items-center justify-between gap-2 px-4 py-3">
        <h2 className="text-sm font-semibold text-ink-heading">{messages.flow.cardTitle}</h2>
        {hasMore ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-expanded={!folded}
            aria-label={folded ? messages.flow.expand : messages.flow.minimize}
            title={folded ? messages.flow.expand : messages.flow.minimize}
            onClick={() => setMinimized(!folded)}
            className={cn("-me-2", FOCUS)}
          >
            {folded ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />}
          </Button>
        ) : null}
      </header>

      {/* Folded: one status line and a thin bar. */}
      {folded && run.total > 0 ? (
        <div className="flex flex-col gap-2 px-4 pb-4">
          <p className="text-sm font-semibold text-ink-heading">{visibleText}</p>
          <progress
            aria-label={messages.generation.statusLabel}
            value={run.done + run.failed}
            max={run.total}
            className={PROGRESS}
          />
        </div>
      ) : null}

      {/* The body scrolls inside the card when it is taller than the space above the canvas. */}
      <div className={cn("flex min-h-0 flex-col gap-4 overflow-y-auto px-4 pb-4", folded && "hidden")}>
        {/* 2. The run (it is started from the Generate button in the dock) */}
        <div className="flex flex-col gap-3">
          {run.total > 0 ? (
            <div className="flex flex-col gap-2">
              <p className="text-sm font-semibold text-ink-heading">{visibleText}</p>
              <progress
                aria-label={messages.generation.statusLabel}
                value={run.done + run.failed}
                max={run.total}
                className={PROGRESS}
              />
              {failedNote ? (
                <p className="flex items-start gap-2 rounded-md border border-error-icon bg-error-bg p-2 text-sm text-error">
                  <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                  {failedNote}
                </p>
              ) : null}
              <p className="text-[0.8125rem] text-ink-muted">{messages.generation.sampleNote}</p>
            </div>
          ) : null}
        </div>

        {/* 3. The version */}
        {run.total > 0 && !running ? (
          <div className="flex flex-col gap-2 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              aria-disabled={!finalise.canFinalise}
              aria-describedby={finalise.canFinalise ? undefined : "finalise-needs"}
              onClick={() => {
                if (finalise.canFinalise) finalise.onFinalise();
              }}
              className={cn("w-full", FOCUS, !finalise.canFinalise && "opacity-60")}
            >
              <Lock aria-hidden />
              {messages.finalise.action}
            </Button>
            {!finalise.canFinalise ? (
              <span id="finalise-needs" className="sr-only">
                {messages.finalise.needsRun}
              </span>
            ) : null}
          </div>
        ) : null}

        {version ? (
          <section
            aria-label={messages.finalise.heading(version.number)}
            className="flex flex-col gap-2 rounded-lg border border-border bg-muted/40 p-3"
          >
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-sm font-semibold text-ink-heading">
                {messages.finalise.heading(version.number)}
              </p>
              <p className="text-sm text-foreground">
                {messages.finalise.count(version.verified, version.total)}
              </p>
            </div>
            {stale ? <p className="text-sm text-error">{messages.finalise.stale(version.number)}</p> : null}
            {/* A short list that scrolls inside the card; the scroll region is keyboard reachable
                and labelled (R-21). */}
            <ul
              aria-label={messages.finalise.checksLabel}
              tabIndex={0}
              className={cn("flex max-h-20 flex-col gap-0.5 overflow-y-auto text-[0.8125rem]", FOCUS)}
            >
              {version.checks.map((check) => (
                <li key={check.id} className="flex items-center gap-1.5">
                  {check.verified ? (
                    <Check aria-hidden className="size-3.5 shrink-0 text-primary" />
                  ) : (
                    <CircleAlert aria-hidden className="size-3.5 shrink-0 text-error" />
                  )}
                  <span className="min-w-0 flex-1 truncate">{check.title}</span>
                  <span className="text-ink-muted">
                    {check.verified ? messages.finalise.passed : messages.finalise.notPassed}
                  </span>
                </li>
              ))}
            </ul>
            <p className="text-sm font-semibold text-ink-heading">
              {messages.finalise.cost(formatUsd(version.costUsd))}
            </p>
            <p className="text-[0.8125rem] text-ink-muted">
              {messages.finalise.costNote} {messages.finalise.sampleNote}
            </p>
            <Button
              type="button"
              size="sm"
              aria-label={messages.finalise.downloadLabel(version.number)}
              aria-disabled={!finalise.exportReady}
              onClick={() => {
                if (finalise.exportReady) finalise.onDownload();
              }}
              className={cn("w-full", FOCUS, !finalise.exportReady && "opacity-60")}
            >
              <Download aria-hidden />
              {messages.finalise.download}
            </Button>
          </section>
        ) : null}

        {version ? (
          <div className="flex flex-col gap-2 border-t border-border pt-3">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={finalise.onToggleKill}
              className={cn(
                "w-full",
                FOCUS,
                !finalise.killed && "border-destructive text-destructive hover:bg-destructive/10 hover:text-destructive"
              )}
            >
              {finalise.killed ? <Play aria-hidden /> : <OctagonX aria-hidden />}
              {finalise.killed ? messages.finalise.killOff : messages.finalise.killOn}
            </Button>
          </div>
        ) : null}
        {finalise.killed ? (
          <p className="text-sm text-error">
            {messages.finalise.killedNote}
          </p>
        ) : null}
      </div>
      <div role="status" aria-live="polite" className="sr-only">
        {finalise.killed ? messages.finalise.killedAnnounce : liveText}
      </div>
    </section>
  );
}
