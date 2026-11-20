import type { RunCounts } from "@/atlas/domain/generation";
import { messages } from "@/atlas/platform/messages";
import { Button } from "@/components/ui/button";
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
}: {
  run: RunCounts;
  visibleText: string;
  failedNote: string;
  liveText: string;
  running: boolean;
  onGenerate: () => void;
}) {
  return (
    <div className="flex w-64 max-w-full flex-col gap-2 rounded-lg border border-border bg-card p-3 shadow-md">
      <Button
        type="button"
        size="sm"
        aria-disabled={running}
        aria-describedby={running ? "generate-busy" : undefined}
        onClick={() => {
          if (!running) onGenerate();
        }}
        className={cn("self-end", FOCUS, running && "opacity-60")}
      >
        {run.total > 0 && !running ? messages.flow.generateAgain : messages.flow.generate}
      </Button>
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
      <div role="status" aria-live="polite" className="sr-only">
        {liveText}
      </div>
    </div>
  );
}
