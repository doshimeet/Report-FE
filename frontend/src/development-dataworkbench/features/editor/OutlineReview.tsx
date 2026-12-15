import type { ReactNode } from "react";

import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";

const m = messages.flow.review;

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

// Presentational (R-27). J1 step 4: before a run starts, the outline (pages and widgets per page)
// is shown with what the run will cost, and the person confirms it. The outline is the same
// OutlinePanel the page properties use, so reorder, hide, remove and add page work here too.
// "Nothing changes silently" (14.1): the confirm button says how many widgets and the cost.
// Radix Dialog through the centred Sheet: focus trap, Escape, focus back to the opener (R-21).
export function OutlineReview({
  open,
  onOpenChange,
  outline,
  widgets,
  pages,
  cost,
  again,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The outline panel, wired to the draft. */
  outline: ReactNode;
  /** Visible widgets the run will cover. */
  widgets: number;
  pages: number;
  /** The estimated cost, formatted. */
  cost: string;
  /** A run already happened: say that existing data is kept. */
  again: boolean;
  onConfirm: () => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="center"
        aria-describedby="outline-review-intro"
        className="gap-4 p-6"
        // Focus the dialog itself, so it reads its title and intro first. The first control is the
        // outline's help button, which would open its popover over the list.
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          if (event.currentTarget instanceof HTMLElement) event.currentTarget.focus();
        }}
      >
        <SheetTitle className="pe-8 text-2xl leading-8 font-bold">{m.title}</SheetTitle>
        <p id="outline-review-intro" className="text-base text-ink-muted">
          {m.intro}
        </p>
        <div className="max-h-[50dvh] min-h-48 overflow-y-auto rounded-lg border border-line">{outline}</div>
        <div className="flex flex-col gap-1 rounded-lg bg-page p-3" role="status">
          <p className="text-base font-semibold">{m.summary(widgets, pages)}</p>
          <p className="text-base">{m.cost(cost)}</p>
          <p className="text-[0.8125rem] leading-5 text-ink-muted">{m.costNote}</p>
          {again ? <p className="text-[0.8125rem] leading-5 text-ink-muted">{m.againNote}</p> : null}
          {widgets === 0 ? <p className="text-sm font-semibold text-error">{m.empty}</p> : null}
        </div>
        <div className="flex flex-wrap justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={() => onOpenChange(false)}
            className={`h-11 ${FOCUS}`}
          >
            {m.cancel}
          </Button>
          <Button
            type="button"
            size="lg"
            aria-disabled={widgets === 0 ? true : undefined}
            onClick={() => {
              if (widgets > 0) onConfirm();
            }}
            className={`h-11 px-6 font-semibold ${FOCUS}${widgets === 0 ? " opacity-60" : ""}`}
          >
            {m.confirm(widgets, cost)}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
