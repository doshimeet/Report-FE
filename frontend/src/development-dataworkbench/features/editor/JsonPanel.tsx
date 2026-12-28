import { useState } from "react";
import { Check, ChevronsDownUp, ChevronsUpDown, Copy, Download, Undo2 } from "lucide-react";
import { cn } from "cn";

import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";

import { JsonTree } from "./JsonTree";
import type { UiTreeState } from "./use-ui-tree";

const m = messages.uiTree;

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid";

/** At most this many corrections at a time. */
const SHOWN_ISSUES = 4;

/** How deep the tree is open on arrival: a product down to its list of pages, a page down to its list of widgets, a
 *  widget down to its content. */
const OPEN_DEPTH = { product: 4, page: 4, widget: 2 } as const;

const LEVELS = ["product", "page", "widget"] as const;

// Dev mode (owner requests 2026-12-11, 2026-12-16 and 2026-12-20): the JSON of the page or the widget
// selected on the canvas, in the properties sidebar in place of its properties, as a browser's inspector
// shows the element picked. The canvas stays usable beside it. An edit is applied with a button, not while
// typing: half-typed JSON would delete or change widgets on its way. Presentational (R-27): everything
// comes from `useUiTree`.
export function JsonPanel({ state }: { state: UiTreeState }) {
  const { counts, productCounts, level, readOnly } = state;
  // Tree to read and fold, like the browser's inspector, or Edit to change the text (owner request
  // 2026-12-17). An edit not yet applied keeps the text view, so it is never out of sight.
  const [chosen, setView] = useState<"tree" | "edit">("tree");
  const view = state.edited || state.issues.length > 0 ? "edit" : chosen;
  // Expand all or Collapse all: every node at once; `round` remounts the tree so each node takes it.
  const [fold, setFold] = useState<{ open: boolean | null; round: number }>({ open: null, round: 0 });
  const status = state.locked && !readOnly
    ? state.locked === "final"
      ? m.lockedFinal
      : m.lockedBusy
    : state.edited
      ? state.changedMeanwhile
        ? m.changedMeanwhile
        : m.unsaved
      : state.note;
  return (
    <section aria-label={m.title} className="flex min-h-0 flex-1 flex-col gap-3 pt-2">
        {/* The whole product, or the page or widget selected (owner request 2026-12-24). */}
        <div role="group" aria-label={m.levelLabel} className="mx-4 grid grid-cols-3 rounded-md border border-line p-0.5">
          {LEVELS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={level === id}
              disabled={!state.levels[id]}
              title={state.levels[id] ? undefined : m.levelMissing[id]}
              onClick={() => state.setLevel(id)}
              className={cn(
                "rounded px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-50 pointer-coarse:min-h-11",
                level === id ? "bg-chosen text-white" : "text-ink enabled:hover:bg-tint",
                FOCUS,
              )}
            >
              {m.levels[id]}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-1 px-4">
          <p className="text-xs leading-snug text-ink-muted">{m.descriptions[level]}</p>
          {productCounts ? <p className="text-xs font-medium text-ink">{m.productCounts(productCounts.pages, productCounts.widgets)}</p> : null}
          {counts ? <p className="text-xs font-medium text-ink">{m.counts(counts.sections, counts.widgets)}</p> : null}
        </div>

        <div className="flex flex-wrap gap-2 px-4">
          {readOnly ? null : (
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
          )}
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

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 px-4">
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
                {id === "edit" && readOnly ? m.views.text : m.views[id]}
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

        {counts?.widgets === 0 ? <p className="px-4 text-sm text-ink-muted">{m.empty}</p> : null}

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
            <JsonTree
              key={`${state.scopeKey}|${level}|${fold.round}`}
              text={state.text}
              open={fold.open}
              openDepth={OPEN_DEPTH[level]}
            />
          </div>
        ) : (
        <textarea
          aria-label={m.codeLabels[level]}
          aria-describedby="ui-tree-status ui-tree-issues"
          aria-invalid={state.issues.length > 0}
          value={state.text}
          readOnly={readOnly || state.locked !== null}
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
    </section>
  );
}
