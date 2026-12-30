import { BookOpen, Copy, RotateCcw, type LucideIcon } from "lucide-react";

import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

import { FOCUS } from "./styles";

const m = messages.chatPage;

function IconAction({ icon: Icon, label, disabled, onClick }: { icon: LucideIcon; label: string; disabled?: boolean; onClick: () => void }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" aria-label={label} disabled={disabled} className={`text-ink-muted hover:text-ink-heading pointer-coarse:size-11 ${FOCUS}`} onClick={onClick}>
          <Icon aria-hidden />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={4}>{label}</TooltipContent>
    </Tooltip>
  );
}

// Presentational (R-27). The end of a reply (owner request 2026-12-22): the requests to send next as one
// quiet list, and what can be done with the reply as icons whose names show on hover and focus.
export function ReplyFooter({
  suggestions,
  onSuggestion,
  onCopy,
  onSources,
  onRetry,
  retryDisabled,
}: {
  suggestions: readonly string[];
  onSuggestion: (text: string) => void;
  onCopy: () => void;
  onSources?: () => void;
  onRetry?: () => void;
  retryDisabled?: boolean;
}) {
  return (
    <TooltipProvider delayDuration={150}>
      <div className="@container mt-1 flex flex-col gap-1.5">
        <div className="flex min-h-8 items-center gap-1">
          {suggestions.length > 0 ? <span aria-hidden className="me-1.5 text-xs font-semibold text-ink-muted">{m.answer.followUps}</span> : null}
          <span className={`flex items-center ${suggestions.length > 0 ? "" : "-ms-1.5"}`}>
            <IconAction icon={Copy} label={m.copy} onClick={onCopy} />
            {onSources ? <IconAction icon={BookOpen} label={m.sources} onClick={onSources} /> : null}
            {onRetry ? <IconAction icon={RotateCcw} label={m.retry} disabled={retryDisabled} onClick={onRetry} /> : null}
          </span>
        </div>
        {suggestions.length > 0 ? (
          <ul aria-label={m.answer.followUps} className={`grid gap-1.5 @xl:grid-cols-2 ${suggestions.length === 3 ? "@2xl:grid-cols-3" : ""}`}>
            {suggestions.map((text) => (
              <li key={text} className="flex">
                <button
                  type="button"
                  className={`min-h-9 w-full cursor-pointer rounded-button border border-line bg-card px-3 py-1.5 text-start text-sm leading-5 text-ink transition-colors hover:border-chosen hover:text-chosen pointer-coarse:min-h-11 ${FOCUS}`}
                  onClick={() => onSuggestion(text)}
                >
                  {text}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </TooltipProvider>
  );
}
