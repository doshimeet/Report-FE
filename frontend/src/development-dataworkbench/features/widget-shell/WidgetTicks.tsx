import { useId } from "react";
import { Check, CheckCheck } from "lucide-react";

import { cn } from "cn";

import { messages } from "@/development-dataworkbench/platform/messages";

const m = messages.widget.ticks;

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/**
 * The ticks beside a widget's pencil (owner request 2026-12-14), the way a chat app marks a message: one
 * grey tick when the widget's data has arrived, two blue ticks when every number is also checked against
 * its source. They replace the Verified and Done chips that sat under the card. Hovering or focusing
 * shows what they mean; two ticks open the evidence when selected. The meaning is in the label and the
 * note as well as the colour (R-20).
 */
export function WidgetTicks({
  title,
  verified,
  total,
  onOpenEvidence,
}: {
  title: string;
  /** Every number of the widget passed its check. */
  verified: boolean;
  /** How many numbers were checked, when known. */
  total: number | null;
  onOpenEvidence?: () => void;
}) {
  const noteId = useId();
  const Icon = verified ? CheckCheck : Check;
  const mark = (
    <Icon
      aria-hidden
      className={cn("size-4", verified ? "text-info" : "text-ink-muted")}
      strokeWidth={2.5}
    />
  );
  const shape = cn(
    "nodrag inline-flex size-8 shrink-0 items-center justify-center rounded-button",
    FOCUS,
  );
  return (
    <span className="group/ticks relative inline-flex">
      {verified && onOpenEvidence ? (
        <button
          type="button"
          aria-label={m.label(title, true)}
          aria-describedby={noteId}
          onClick={onOpenEvidence}
          className={cn(shape, "hover:bg-accent")}
        >
          {mark}
        </button>
      ) : (
        // Focusable, so the note can be read from the keyboard too.
        <span role="img" tabIndex={0} aria-label={m.label(title, verified)} aria-describedby={noteId} className={shape}>
          {mark}
        </span>
      )}
      <span
        id={noteId}
        role="tooltip"
        className="pointer-events-none invisible absolute end-0 top-full z-30 mt-1 flex w-56 flex-col gap-0.5 rounded-lg border border-border bg-card px-3 py-2 text-xs text-ink-muted opacity-0 shadow-md transition-opacity group-hover/ticks:visible group-hover/ticks:opacity-100 group-focus-within/ticks:visible group-focus-within/ticks:opacity-100"
      >
        <span className="font-semibold text-ink-heading">{verified ? m.verified : m.generated}</span>
        <span>{verified ? m.verifiedInfo(total) : m.generatedInfo}</span>
      </span>
    </span>
  );
}
