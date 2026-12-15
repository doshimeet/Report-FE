import { Check, CircleAlert, LoaderCircle, Lock, OctagonX, Play } from "lucide-react";

import type { RunCounts } from "@/development-dataworkbench/domain/generation";
import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";
import { formatUsd } from "@/development-dataworkbench/domain/cost";
import type { FinalVersion } from "@/development-dataworkbench/state/finalise-store";
import { cn } from "cn";
import type { ExportFormat } from "@/development-dataworkbench/domain/report-export";
import type { Reviewer } from "@/development-dataworkbench/domain/review";

import { DownloadMenu } from "./DownloadMenu";
import { ReviewRequestCard } from "./ReviewRequestCard";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

const PROGRESS =
  "h-2 w-full [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:rounded-full [&::-webkit-progress-bar]:bg-surface-2 [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-primary";

// Presentational (R-27). The body of the Generate drawer, top to bottom:
//   1. the run: the Generate button when it is offered (a spinning ring while it runs), progress and
//      any failure,
//   2. Finalise, until there is a version,
//   3. the version card: its heading and "n of m values verified", the "report changed" warning with
//      its own Finalise button, the checks, the cost and Download PDF,
//   4. the kill switch, below a divider.
// The polite live region lives in the screen, so a run is announced even with the drawer closed (R-19).
// aria-disabled keeps focus on a button while it is inactive.
export function GeneratePanel({
  run,
  visibleText,
  failedNote,
  running,
  simulated = true,
  onGenerate,
  generateLabel,
  finalise,
}: {
  run: RunCounts;
  visibleText: string;
  failedNote: string;
  running: boolean;
  /** False when the run and the checks come from the API. The sample notes and the cost are then left out. */
  simulated?: boolean;
  /** Absent when Generate is not offered. The button is then left out. */
  onGenerate?: () => void;
  generateLabel: string;
  finalise: {
    version: FinalVersion | null;
    stale: boolean;
    canFinalise: boolean;
    onFinalise: () => void;
    exportReady: boolean;
    killed: boolean;
    onToggleKill: () => void;
    onDownload: (format: ExportFormat) => void;
    /** The format being made, or null. */
    exportBusy: ExportFormat | null;
    /** Asks a reviewer to approve the current version (J1 step 7). */
    onRequestReview: (reviewer: Reviewer, note: string) => void;
  };
}) {
  const { version, stale } = finalise;
  const generateBlocked = running || finalise.killed;

  return (
    <div className="flex min-h-0 flex-col gap-3">
      {/* 1. The run */}
      {onGenerate ? (
        <Button
          type="button"
          aria-disabled={generateBlocked}
          aria-busy={running}
          aria-describedby={running ? "generate-busy" : finalise.killed ? "generate-killed" : undefined}
          onClick={() => {
            if (!generateBlocked) onGenerate();
          }}
          className={cn("w-full", FOCUS, generateBlocked && "opacity-60")}
        >
          {running ? (
            <LoaderCircle aria-hidden className="motion-safe:animate-spin" />
          ) : (
            <Play aria-hidden />
          )}
          {generateLabel}
        </Button>
      ) : null}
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
          {simulated ? (
            <p className="text-[0.8125rem] text-ink-muted">{messages.generation.sampleNote}</p>
          ) : null}
        </div>
      ) : null}

      {/* 2. Finalise, until a version exists (after that the warning below has its own button) */}
      {run.total > 0 && !running && !version ? (
        <>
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
        </>
      ) : null}

      {/* 3. The version card */}
      {version ? (
        <section
          aria-label={messages.finalise.heading(version.number)}
          className="flex flex-col gap-3 rounded-xl border border-border bg-muted/60 p-3.5"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs font-bold text-ink-heading">{messages.finalise.heading(version.number)}</p>
            <p className="text-end text-xs font-medium text-ink">
              {messages.finalise.count(version.verified, version.total)}
            </p>
          </div>
          {stale ? (
            <div className="flex items-start justify-between gap-2 rounded-lg border border-error-icon bg-error-bg px-2.5 py-2">
              <p className="text-[11px] leading-snug font-medium text-error">
                {messages.finalise.stale(version.number)}
              </p>
              <Button
                type="button"
                size="xs"
                variant="destructive"
                aria-disabled={!finalise.canFinalise}
                onClick={() => {
                  if (finalise.canFinalise) finalise.onFinalise();
                }}
                className={cn("shrink-0", FOCUS, !finalise.canFinalise && "opacity-60")}
              >
                {messages.finalise.shortAction}
              </Button>
            </div>
          ) : null}
          {/* A short list that scrolls inside the drawer; the scroll region is keyboard reachable and
              labelled (R-21). */}
          <ul
            aria-label={messages.finalise.checksLabel}
            tabIndex={0}
            className={cn(
              "flex max-h-28 flex-col gap-1.5 overflow-y-auto border-y border-border py-2 pe-1.5 text-xs",
              FOCUS
            )}
          >
            {version.checks.map((check) => (
              <li key={check.id} className="flex items-center gap-2">
                {check.verified ? (
                  <Check aria-hidden className="size-3.5 shrink-0 text-primary" />
                ) : (
                  <CircleAlert aria-hidden className="size-3.5 shrink-0 text-error" />
                )}
                <span className="min-w-0 flex-1 truncate">{check.title}</span>
                <span className="text-[11px] font-medium text-ink-muted">
                  {check.verified ? messages.finalise.passed : messages.finalise.notPassed}
                </span>
              </li>
            ))}
          </ul>
          {simulated ? (
            <div className="space-y-1">
              <p className="text-xs font-bold text-ink-heading">
                {messages.finalise.cost(formatUsd(version.costUsd))}
              </p>
              <p className="text-[11px] leading-relaxed text-ink-muted">
                {messages.finalise.costNote} {messages.finalise.sampleNote}
              </p>
            </div>
          ) : null}
          <ReviewRequestCard
            // A new version starts with a fresh form.
            key={version.number}
            request={version.review ?? null}
            stale={stale}
            simulated={simulated}
            onRequest={finalise.onRequestReview}
          />
          <DownloadMenu
            canExport={finalise.exportReady}
            lockedHint={messages.print.needsFinal}
            busy={finalise.exportBusy}
            onDownload={finalise.onDownload}
            label={messages.finalise.download}
            ariaLabel={messages.finalise.downloadLabel(version.number)}
            align="start"
          />
        </section>
      ) : null}

      {/* 4. The kill switch */}
      {version ? (
        <div className="border-t border-border pt-3">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={finalise.onToggleKill}
            className={cn(
              "w-full",
              FOCUS,
              !finalise.killed &&
                "border-destructive text-destructive hover:bg-destructive/10 hover:text-destructive"
            )}
          >
            {finalise.killed ? <Play aria-hidden /> : <OctagonX aria-hidden />}
            {finalise.killed ? messages.finalise.killOff : messages.finalise.killOn}
          </Button>
        </div>
      ) : null}
      {finalise.killed ? <p className="text-sm text-error">{messages.finalise.killedNote}</p> : null}
    </div>
  );
}
