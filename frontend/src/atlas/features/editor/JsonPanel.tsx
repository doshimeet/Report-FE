import { Copy, Download, X } from "lucide-react";

import { messages } from "@/atlas/platform/messages";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetTitle } from "@/components/ui/sheet";

import type { UiTreeState } from "./use-ui-tree";

const m = messages.uiTree;

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid";

// The report JSON panel (owner request 2026-12-11). It opens from the end edge and is not modal, so
// the canvas stays usable behind it and the JSON can be watched while widgets change. Presentational
// (R-27): the tree, copy and download come from `useUiTree`.
export function JsonPanel({ state }: { state: UiTreeState }) {
  const { counts } = state.tree;
  return (
    <Sheet open={state.open} onOpenChange={state.setOpen} modal={false}>
      <SheetContent
        side="end"
        aria-modal={false}
        aria-describedby="ui-tree-description"
        onInteractOutside={(event) => event.preventDefault()}
        className="w-[min(36rem,calc(100vw-1rem))] gap-3 overflow-hidden border-s border-line p-0 shadow-xl"
      >
        <div className="flex items-start gap-2 border-b border-line px-4 pt-4 pb-3">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <SheetTitle className="text-base">{m.title}</SheetTitle>
            <p id="ui-tree-description" className="text-xs leading-snug text-ink-muted">
              {m.description}
            </p>
            <p className="text-xs font-medium text-ink">
              {m.counts(counts.pages, counts.sections, counts.widgets)}
            </p>
          </div>
          <SheetClose asChild>
            <Button type="button" variant="ghost" size="icon" aria-label={m.close} title={m.close} className={FOCUS}>
              <X aria-hidden />
            </Button>
          </SheetClose>
        </div>

        <div className="flex gap-2 px-4">
          <Button type="button" variant="outline" size="sm" onClick={() => void state.copy()} className={FOCUS}>
            <Copy aria-hidden />
            {m.copy}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={state.download} className={FOCUS}>
            <Download aria-hidden />
            {m.download}
          </Button>
        </div>

        {counts.widgets === 0 ? <p className="px-4 text-sm text-ink-muted">{m.empty}</p> : null}

        <pre
          role="region"
          aria-label={m.codeLabel}
          tabIndex={0}
          className={`mx-4 mb-4 min-h-0 flex-1 overflow-auto rounded-lg border border-line bg-surface-2 p-3 font-mono text-xs leading-relaxed text-ink ${FOCUS}`}
        >
          {state.json}
        </pre>

        <div role="status" aria-live="polite" className="sr-only">
          {state.announcement}
        </div>
      </SheetContent>
    </Sheet>
  );
}
