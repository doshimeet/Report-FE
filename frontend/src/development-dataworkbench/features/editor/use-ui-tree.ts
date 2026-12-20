import { useCallback, useEffect, useMemo, useState } from "react";

import type { LayoutResult } from "@/development-dataworkbench/domain/layout";
import {
  buildUiTree,
  scopeNode,
  uiTreeFileName,
  uiTreeJson,
  type UiTree,
  type UiTreeScope,
  type UiTreeVersion,
} from "@/development-dataworkbench/domain/ui-tree";
import { applyScopedTree, type TreeIssue } from "@/development-dataworkbench/domain/ui-tree-edit";
import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import { useLive } from "@/development-dataworkbench/live/backend";
import { messages } from "@/development-dataworkbench/platform/messages";
import { ROUTES } from "@/development-dataworkbench/platform/routes";
import { useDraftStore } from "@/development-dataworkbench/state/draft-store";
import { useRequestStore } from "@/development-dataworkbench/state/request-store";
import { useViewStore } from "@/development-dataworkbench/state/view-store";

const m = messages.uiTree;

/** An edit of the JSON that is not applied yet, with the report it started from. */
interface JsonDraft {
  text: string;
  base: UiTree;
  issues: TreeIssue[];
}

// Dev mode: the selected page or widget as nested JSON (owner requests 2026-12-11, 2026-12-16 and
// 2026-12-20), both ways. It stays on while the selection changes, as a browser's inspector does. The JSON is
// derived from the same widgets and layout the canvas draws, so any widget change shows in it at once. An
// applied edit goes into the draft store like an edit on the canvas, so the pages draw it and, with the
// API on, it is saved the same way. Everything lives here so the panel stays presentational (R-27).
export function useUiTree(
  widgets: WidgetModel[],
  layout: LayoutResult,
  version: UiTreeVersion,
  /** What is selected on the canvas, or null with nothing selected. */
  scope: UiTreeScope | null,
  { locked, onRemoved }: { locked: "busy" | "final" | null; onRemoved: (ids: string[]) => void }
) {
  // Untitled until a report is made from the request, as the header shows it.
  const reportTitle = useRequestStore((state) => (state.created ? state.fields.request : ""));
  const query = useRequestStore((state) => (state.created ? state.fields.request : ""));
  const rootId = useRequestStore((state) => state.reportId);
  const liveId = useLive((state) => state.report?.id ?? "");
  const report = `${rootId}|${liveId}`;
  const { number, status } = version;
  // Dev mode itself: off until it is turned on.
  const [open, setOpen] = useState(false);
  // An edit belongs to the page or the widget it was made in, of that report. One that waits is still
  // there when the person comes back to it.
  const scopeKey = `${report}|${scope ? (scope.kind === "page" ? scope.pageId : scope.instanceId) : ""}`;
  const [drafts, setDrafts] = useState<Record<string, JsonDraft>>({});
  const draft = drafts[scopeKey] ?? null;
  const setDraft = (next: JsonDraft | null) =>
    setDrafts((previous) => {
      const { [scopeKey]: before, ...rest } = previous;
      if (next) return { ...rest, [scopeKey]: next };
      return before ? rest : previous;
    });
  // One text per action (R-19); the tick makes a repeated text announce again.
  const [note, setNote] = useState({ text: "", tick: 0 });
  const announce = (text: string) => setNote((previous) => ({ text, tick: previous.tick + 1 }));
  // What was said about one selection does not stand over the next.
  const [notedKey, setNotedKey] = useState(scopeKey);
  if (notedKey !== scopeKey) {
    setNotedKey(scopeKey);
    setNote((previous) => ({ ...previous, text: "" }));
  }

  const tree = useMemo(
    () =>
      buildUiTree({
        rootId,
        query,
        version: { number, status },
        path: ROUTES.workspace,
        reportTitle,
        widgets,
        layout,
        labels: {
          routeTitle: m.routeTitle,
          page: m.page,
          canvas: m.canvas,
          row: m.row,
          untitledReport: m.untitledReport,
        },
      }),
    [rootId, query, number, status, reportTitle, widgets, layout]
  );
  const node = scopeNode(tree, scope);
  const json = useMemo(() => (node ? uiTreeJson(node) : ""), [node]);
  const baseNode = draft ? scopeNode(draft.base, scope) : null;
  const baseJson = useMemo(() => (baseNode ? uiTreeJson(baseNode) : null), [baseNode]);
  const text = draft?.text ?? json;
  const fileName = uiTreeFileName(node?.title ?? "");

  // The end-to-end tests read the whole report here; the app shows only the selection's part. Development only.
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    (window as unknown as { __reportJson?: UiTree }).__reportJson = tree;
  }, [tree]);

  const edit = (next: string) => {
    if (locked || !scope) return;
    announce("");
    const base = draft?.base ?? tree;
    // Typed back to where it started: nothing is waiting any more.
    if (next === (baseJson ?? json)) setDraft(null);
    else setDraft({ text: next, base, issues: [] });
  };

  const discard = () => {
    setDraft(null);
    announce(m.discarded);
  };

  const apply = () => {
    if (!draft || !scope || locked) return;
    const store = useDraftStore.getState();
    const view = useViewStore.getState();
    const now = {
      widgets: store.widgets,
      minPages: store.minPages,
      orientation: store.orientation,
      layoutMode: view.layoutMode,
    };
    const result = applyScopedTree(draft.text, draft.base, scope, now);
    if (!result.ok) {
      setDraft({ ...draft, issues: result.issues });
      return;
    }
    const { change } = result;
    const unchanged =
      change.removed.length === 0 &&
      change.minPages === now.minPages &&
      change.orientation === now.orientation &&
      change.layoutMode === now.layoutMode &&
      change.widgets.length === now.widgets.length &&
      change.widgets.every((widget, index) => widget === now.widgets[index]);
    setDraft(null);
    if (unchanged) {
      announce(m.unchanged);
      return;
    }
    store.applyEdit(change);
    if (change.layoutMode !== now.layoutMode) view.setLayoutMode(change.layoutMode);
    if (change.removed.length > 0) onRemoved(change.removed.map(({ widget }) => widget.id));
    announce(m.applied);
  };

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(text);
      announce(m.copied);
    } catch {
      announce(m.copyFailed);
    }
  }, [text]);

  const download = useCallback(() => {
    const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
    announce(m.downloaded(fileName));
  }, [text, fileName]);

  return {
    open,
    setOpen,
    kind: scope?.kind ?? null,
    /** Changes with the selection, so its tree starts folded as it should. */
    scopeKey,
    /** The sections and widgets of the page shown. Null for a widget. */
    counts:
      node?.entity_type === "page"
        ? { sections: node.sections.length, widgets: node.sections.reduce((n, section) => n + section.widgets.length, 0) }
        : null,
    text,
    edited: draft !== null,
    changedMeanwhile: baseJson !== null && baseJson !== json,
    issues: draft?.issues ?? [],
    locked,
    edit,
    apply,
    discard,
    copy,
    download,
    note: note.text,
    announcement: note.tick % 2 === 0 ? note.text : `${note.text}​`,
  };
}

export type UiTreeState = ReturnType<typeof useUiTree>;
