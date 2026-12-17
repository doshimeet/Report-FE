import { useCallback, useMemo, useState } from "react";

import type { LayoutResult } from "@/development-dataworkbench/domain/layout";
import { buildUiTree, uiTreeFileName, uiTreeJson, type UiTree, type UiTreeVersion } from "@/development-dataworkbench/domain/ui-tree";
import { applyUiTree, type TreeIssue } from "@/development-dataworkbench/domain/ui-tree-edit";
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
  report: string;
  issues: TreeIssue[];
}

// Dev mode: the report as nested JSON (owner requests 2026-12-11 and 2026-12-16), both ways. The JSON is
// derived from the same widgets and layout the canvas draws, so any widget change shows in it at once. An
// applied edit goes into the draft store like an edit on the canvas, so the pages draw it and, with the
// API on, it is saved the same way. Everything lives here so the panel stays presentational (R-27).
export function useUiTree(
  widgets: WidgetModel[],
  layout: LayoutResult,
  version: UiTreeVersion,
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
  const [stored, setDraft] = useState<JsonDraft | null>(null);
  // An edit belongs to the report it was made in.
  const draft = stored?.report === report ? stored : null;
  // One text per action (R-19); the tick makes a repeated text announce again.
  const [note, setNote] = useState({ text: "", tick: 0 });
  const announce = (text: string) => setNote((previous) => ({ text, tick: previous.tick + 1 }));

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
  const json = useMemo(() => uiTreeJson(tree), [tree]);
  const baseJson = useMemo(() => (draft ? uiTreeJson(draft.base) : null), [draft]);
  const text = draft?.text ?? json;
  const fileName = uiTreeFileName(tree.title);

  const edit = (next: string) => {
    if (locked) return;
    announce("");
    const base = draft?.base ?? tree;
    // Typed back to where it started: nothing is waiting any more.
    if (next === (baseJson ?? json)) setDraft(null);
    else setDraft({ text: next, base, report, issues: [] });
  };

  const discard = () => {
    setDraft(null);
    announce(m.discarded);
  };

  const apply = () => {
    if (!draft || locked) return;
    const store = useDraftStore.getState();
    const view = useViewStore.getState();
    const now = {
      widgets: store.widgets,
      minPages: store.minPages,
      orientation: store.orientation,
      layoutMode: view.layoutMode,
    };
    const result = applyUiTree(draft.text, draft.base, now);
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
    tree,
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
