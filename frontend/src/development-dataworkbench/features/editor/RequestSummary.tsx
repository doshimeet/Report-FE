import { useId, useState } from "react";
import { ChevronDown, Pencil } from "lucide-react";
import { cn } from "cn";

import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

// Presentational (R-27). The request in one line under the app bar, with a disclosure (button with
// aria-expanded, native keyboard support) that expands to the full details and an "Edit the request"
// action. Only rendered once a report exists. The open state is local to the control.
export function RequestSummary({
  line,
  details,
  onEdit,
}: {
  line: string;
  details: { label: string; value: string }[];
  onEdit: () => void;
}) {
  const [open, setOpen] = useState(false);
  const regionId = useId();
  return (
    <section
      aria-label={messages.summary.label}
      className="shrink-0 border-b border-line bg-card px-4 py-1 md:px-6"
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={regionId}
        onClick={() => setOpen((value) => !value)}
        className={cn(
          "flex min-h-11 w-full items-center gap-2 rounded-sm text-start text-sm hover:bg-tint-hover",
          FOCUS
        )}
      >
        <ChevronDown
          aria-hidden
          className={cn("size-4 shrink-0 motion-safe:transition-transform", open && "rotate-180")}
        />
        <span className="shrink-0 font-semibold text-ink-heading">{messages.summary.request}</span>
        <span className="min-w-0 flex-1 truncate text-ink">{line}</span>
        <span className="shrink-0 text-[0.8125rem] text-ink-muted">
          {open ? messages.summary.hide : messages.summary.show}
        </span>
      </button>
      <div id={regionId} hidden={!open} className="pb-3 ps-6">
        <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
          {details.map((item) => (
            <div key={item.label}>
              <dt className="text-[0.8125rem] leading-4 font-semibold text-ink-muted">{item.label}</dt>
              <dd className="text-sm break-words text-ink">{item.value || messages.summary.notSet}</dd>
            </div>
          ))}
        </dl>
        <Button type="button" variant="outline" size="sm" onClick={onEdit} className={`mt-3 ${FOCUS}`}>
          <Pencil aria-hidden />
          {messages.summary.edit}
        </Button>
      </div>
    </section>
  );
}
