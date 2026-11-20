import { Check, CircleAlert, Download, Lock, OctagonX, Play } from "lucide-react";

import type { RunCounts } from "@/atlas/domain/generation";
import { messages } from "@/atlas/platform/messages";
import { Button } from "@/components/ui/button";
import { formatUsd } from "@/atlas/domain/cost";
import type { FinalVersion } from "@/atlas/state/finalise-store";
import { cn } from "cn";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

// Presentational (R-27). The generate control, a small card in the bottom-end cluster of the canvas
// (above the chat button). It is rendered only while the canvas has widgets: with nothing on the
// canvas there is nothing to generate, so the control is absent rather than disabled. The visible
// progress line updates per widget but is not live; the polite live region changes only at the
// start and the end of a run (R-19). aria-disabled keeps focus on the button while a run is active.
export function GeneratePanel({
  run,
  visibleText,
  failedNote,
  liveText,
  running,
  onGenerate,
  finalise,
}: {
  run: RunCounts;
  visibleText: string;
  failedNote: string;
  liveText: string;
  running: boolean;
  onGenerate: () => void;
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
  return (
    <div className="flex w-64 max-w-full flex-col gap-2 rounded-lg border border-border bg-card p-3 shadow-md">
      <Button
        type="button"
        size="sm"
        aria-disabled={running || finalise.killed}
        aria-describedby={running ? "generate-busy" : finalise.killed ? "generate-killed" : undefined}
        onClick={() => {
          if (!running && !finalise.killed) onGenerate();
        }}
        className={cn("self-end", FOCUS, (running || finalise.killed) && "opacity-60")}
      >
        {run.total > 0 && !running ? messages.flow.generateAgain : messages.flow.generate}
      </Button>
      {run.total > 0 && !running && !finalise.canFinalise ? (
        <span id="finalise-needs" className="sr-only">
          {messages.finalise.needsRun}
        </span>
      ) : null}
      {running ? (
        <span id="generate-busy" className="sr-only">
          {messages.flow.generateBusy}
        </span>
      ) : null}
      {run.total > 0 ? (
        <>
          <p className="text-sm font-semibold text-ink-heading">{visibleText}</p>
          <progress
            aria-label={messages.generation.statusLabel}
            value={run.done + run.failed}
            max={run.total}
            className="h-2 w-full [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:rounded-full [&::-webkit-progress-bar]:bg-surface-2 [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-primary"
          />
          {failedNote ? <p className="text-sm text-error">{failedNote}</p> : null}
          <p className="text-[0.8125rem] text-ink-muted">{messages.generation.sampleNote}</p>
        </>
      ) : null}
      {run.total > 0 && !running ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          aria-disabled={!finalise.canFinalise}
          aria-describedby={finalise.canFinalise ? undefined : "finalise-needs"}
          onClick={() => {
            if (finalise.canFinalise) finalise.onFinalise();
          }}
          className={cn("self-end", FOCUS, !finalise.canFinalise && "opacity-60")}
        >
          <Lock aria-hidden />
          {messages.finalise.action}
        </Button>
      ) : null}
      {version ? (
        <section aria-label={messages.finalise.heading(version.number)} className="flex flex-col gap-1">
          <p className="text-sm font-semibold text-ink-heading">
            {messages.finalise.heading(version.number)}
          </p>
          <p className="text-sm text-foreground">
            {messages.finalise.count(version.verified, version.total)}
          </p>
          {stale ? (
            <p className="text-sm text-error">{messages.finalise.stale(version.number)}</p>
          ) : null}
          <ul aria-label={messages.finalise.checksLabel} className="flex flex-col gap-0.5 text-[0.8125rem]">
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
            className={cn("self-end", FOCUS, !finalise.exportReady && "opacity-60")}
          >
            <Download aria-hidden />
            {messages.finalise.download}
          </Button>
        </section>
      ) : null}
      {version ? (
        <Button
          type="button"
          size="sm"
          variant={finalise.killed ? "outline" : "destructive"}
          onClick={finalise.onToggleKill}
          className={cn("self-end", FOCUS)}
        >
          {finalise.killed ? <Play aria-hidden /> : <OctagonX aria-hidden />}
          {finalise.killed ? messages.finalise.killOff : messages.finalise.killOn}
        </Button>
      ) : null}
      {finalise.killed ? (
        <p id="generate-killed" className="text-sm text-error">
          {messages.finalise.killedNote}
        </p>
      ) : null}
      <div role="status" aria-live="polite" className="sr-only">
        {finalise.killed ? messages.finalise.killedAnnounce : liveText}
      </div>
    </div>
  );
}
