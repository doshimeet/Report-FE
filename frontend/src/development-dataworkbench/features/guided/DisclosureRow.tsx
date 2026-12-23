import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

/** A list whose rows are parted by lines, in one frame. */
export const ROWS = "divide-y divide-line overflow-hidden rounded-[var(--widget-radius)] border border-line bg-card";
export const ROW_TRIGGER =
  "group flex min-h-13 w-full min-w-0 cursor-pointer items-center gap-3 px-4 py-2.5 text-start transition-colors hover:bg-tint-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid";

/** The words of a row: its number for a screen reader, what it is called, and what it holds. */
export function RowWords({ name, title, detail }: { name: string; title: string; detail: string }) {
  return (
    <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-baseline sm:gap-3">
      <span className="text-sm font-semibold break-words text-ink-heading">
        <span className="sr-only">{name}: </span>
        {title}
      </span>
      <span className="text-[0.8125rem] leading-5 break-words text-ink-muted">{detail}</span>
    </span>
  );
}

// Presentational (R-27). One line of a list of the Widgets step, which opens to show the rest. It starts
// closed, so the step reads as a short list (owner request 2026-12-21).
export function DisclosureRow({
  name,
  title,
  detail,
  actions,
  level = 3,
  children,
}: {
  /** "Suggested widget 2": said, not shown. */
  name: string;
  title: string;
  detail: string;
  actions?: ReactNode;
  /** The heading level of the row. */
  level?: 3 | 4;
  children: ReactNode;
}) {
  const Heading = `h${level}` as const;
  return (
    <li className="min-w-0 scroll-my-4">
      <Collapsible>
        <div className="flex items-center pe-3">
          <Heading className="min-w-0 flex-1">
            <CollapsibleTrigger className={ROW_TRIGGER}>
              <ChevronRight aria-hidden className="size-4 shrink-0 text-ink-muted transition-transform group-data-[state=open]:rotate-90" />
              <RowWords name={name} title={title} detail={detail} />
            </CollapsibleTrigger>
          </Heading>
          {actions}
        </div>
        <CollapsibleContent className="border-t border-line p-4 sm:p-5">{children}</CollapsibleContent>
      </Collapsible>
    </li>
  );
}
