import { useState } from "react";
import { Check, ChevronsDownUp, ChevronsUpDown, Copy, Download, Undo2, X } from "lucide-react";
import { cn } from "cn";

import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetTitle } from "@/components/ui/sheet";

import { JsonTree } from "./JsonTree";
import type { UiTreeState } from "./use-ui-tree";

const m = messages.uiTree;

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid";

/** At most this many corrections at a time. */
const SHOWN_ISSUES = 4;

// The Dev mode panel (owner requests 2026-12-11 and 2026-12-16): the report JSON, there only while Dev mode
// is on. Closing it turns Dev mode off. It opens from the right, under the header so its button stays in
// reach. It is not modal: the canvas stays usable, and from 1024px it sits beside the properties while
// something is selected, so the JSON can be watched while widgets change. An edit is applied with a button,
// not while typing: half-typed JSON would delete or change widgets on its way. PROPOSED (R-35): narrower
// beside the properties, to leave the canvas room. Presentational (R-27): everything comes from `useUiTree`.
export function JsonPanel({ state, besideProperties }: { state: UiTreeState; besideProperties: boolean }) {
  const { counts } = state.tree;
  // Tree to read and fold, like the browser's inspector, or Edit to change the text (owner request
  // 2026-12-17). An edit not yet applied keeps the text view, so it is never out of sight.
  const [chosen, setView] = useState<"tree" | "edit">("tree");
  const view = state.edited || state.issues.length > 0 ? "edit" : chosen;
  // Expand all or Collapse all: every node at once; `round` remounts the tree so each node takes it.
  const [fold, setFold] = useState<{ open: boolean | null; round: number }>({ open: null, round: 0 });
  const status = state.locked
    ? state.locked === "final"
      ? m.lockedFinal
      : m.lockedBusy
    : state.edited
      ? state.changedMeanwhile
        ? m.changedMeanwhile
        : m.unsaved
      : state.note;
  return (
    <Sheet open={state.open} onOpenChange={state.setOpen} modal={false}>
      <SheetContent
        side="end"
        aria-modal={false}
        aria-describedby="ui-tree-description"
        onInteractOutside={(event) => event.preventDefault()}
        className={cn(
          "top-12 w-[min(36rem,calc(100vw-1rem))] gap-3 overflow-hidden border-s border-line p-0 shadow-xl",
          besideProperties && "lg:end-80 lg:w-96"
        )}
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

        <div className="flex flex-wrap gap-2 px-4">
          <Button
            type="button"
            size="sm"
            disabled={!state.edited || state.locked !== null}
            onClick={state.apply}
            className={FOCUS}
          >
            <Check aria-hidden />
            {m.apply}
          </Button>
          {state.edited ? (
            <Button type="button" variant="outline" size="sm" onClick={state.discard} className={FOCUS}>
              <Undo2 aria-hidden />
              {m.discard}
            </Button>
          ) : null}
          <Button type="button" variant="outline" size="sm" onClick={() => void state.copy()} className={FOCUS}>
            <Copy aria-hidden />
            {m.copy}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={state.download} className={FOCUS}>
            <Download aria-hidden />
            {m.download}
          </Button>
        </div>

        <div className="flex items-center gap-2 px-4">
          <div role="group" aria-label={m.viewLabel} className="inline-flex rounded-md border border-line p-0.5">
            {(["tree", "edit"] as const).map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={view === id}
                disabled={id === "tree" && view === "edit" && chosen === "tree"}
                onClick={() => setView(id)}
                className={cn(
                  "rounded px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-50",
                  view === id ? "bg-chosen text-white" : "text-ink hover:bg-tint",
                  FOCUS,
                )}
              >
                {m.views[id]}
              </button>
            ))}
          </div>
          {view === "tree" ? (
            <>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setFold(({ round }) => ({ open: true, round: round + 1 }))}
                className={FOCUS}
              >
                <ChevronsUpDown aria-hidden />
                {m.expandAll}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setFold(({ round }) => ({ open: false, round: round + 1 }))}
                className={FOCUS}
              >
                <ChevronsDownUp aria-hidden />
                {m.collapseAll}
              </Button>
            </>
          ) : null}
        </div>

        {counts.widgets === 0 ? <p className="px-4 text-sm text-ink-muted">{m.empty}</p> : null}

        <p id="ui-tree-status" className="px-4 text-xs leading-snug text-ink-muted empty:hidden">
          {status}
        </p>

        <div role="alert" id="ui-tree-issues" className="px-4 empty:hidden">
          {state.issues.length > 0 ? (
            <div className="max-h-40 overflow-y-auto rounded-lg border border-destructive p-3 text-xs leading-snug text-ink">
              <p className="font-semibold">{m.issuesTitle}</p>
              <ul className="mt-1 list-disc space-y-1 ps-4 break-words">
                {state.issues.slice(0, SHOWN_ISSUES).map((issue, index) => (
                  <li key={index}>{m.issues[issue.code](issue.path, issue.detail)}</li>
                ))}
              </ul>
              {state.issues.length > SHOWN_ISSUES ? (
                <p className="mt-1">{m.moreIssues(state.issues.length - SHOWN_ISSUES)}</p>
              ) : null}
            </div>
          ) : null}
        </div>

        {view === "tree" ? (
          <div className="mx-4 mb-4 min-h-0 flex-1 overflow-auto rounded-lg border border-line bg-surface-2 p-2" dir="ltr">
            <JsonTree key={fold.round} text={state.text} open={fold.open} />
          </div>
        ) : (
        <textarea
          aria-label={m.codeLabel}
          aria-describedby="ui-tree-status ui-tree-issues"
          aria-invalid={state.issues.length > 0}
          value={state.text}
          readOnly={state.locked !== null}
          onChange={(event) => state.edit(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey)) return;
            event.preventDefault();
            state.apply();
          }}
          wrap="off"
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          dir="ltr"
          className={`mx-4 mb-4 min-h-0 flex-1 resize-none overflow-auto rounded-lg border border-line bg-surface-2 p-3 font-mono text-xs leading-relaxed text-ink aria-invalid:border-destructive ${FOCUS}`}
        />
        )}

        <div role="status" aria-live="polite" className="sr-only">
          {state.announcement}
        </div>
      </SheetContent>
    </Sheet>
  );
}
