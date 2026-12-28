import { useCallback, useEffect, useMemo, useState } from "react";

import type { LayoutResult } from "@/development-dataworkbench/domain/layout";
import type { SettledSettings } from "@/development-dataworkbench/domain/app-settings";
import {
  buildUiTree,
  pageIdOf,
  scopeNode,
  uiTreeFileName,
  uiTreeJson,
  type UiTree,
  type UiTreeLevel,
  type UiTreeScope,
  type UiTreeVersion,
} from "@/development-dataworkbench/domain/ui-tree";
import { applyScopedTree, type TreeIssue } from "@/development-dataworkbench/domain/ui-tree-edit";
import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import { useLive } from "@/development-dataworkbench/live/backend";
import { messages } from "@/development-dataworkbench/platform/messages";
import { useDraftStore } from "@/development-dataworkbench/state/draft-store";
import { useRequestStore } from "@/development-dataworkbench/state/request-store";
import { useViewStore } from "@/development-dataworkbench/state/view-store";

import type { CanvasPlaces } from "./use-places";

const m = messages.uiTree;

/** An edit of the JSON that is not applied yet, with the report it started from. */
interface JsonDraft {
  text: string;
  base: UiTree;
  issues: TreeIssue[];
}

/** Both give what to say about it. */
async function copyJson(text: string): Promise<string> {
  try {
    await navigator.clipboard.writeText(text);
    return m.copied;
  } catch {
    return m.copyFailed;
  }
}

function downloadJson(text: string, fileName: string): string {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
  return m.downloaded(fileName);
}

// Dev mode: the selected page or widget as nested JSON (owner requests 2026-12-11, 2026-12-16 and
// 2026-12-20), both ways, or the whole product to read (owner request 2026-12-24). It stays on while the selection changes, as a browser's inspector does. The JSON is
// derived from the same widgets and layout the canvas draws, so any widget change shows in it at once. An
// applied edit goes into the draft store like an edit on the canvas, so the pages draw it and, with the
// API on, it is saved the same way. Everything lives here so the panel stays presentational (R-27).
export function useUiTree(
  widgets: WidgetModel[],
  layout: LayoutResult,
  { pages: places, paths }: Pick<CanvasPlaces, "pages" | "paths">,
  settings: SettledSettings,
  version: UiTreeVersion,
  /** What is selected on the canvas, or null with nothing selected. */
  selected: UiTreeScope | null,
  { locked, onRemoved }: { locked: "busy" | "final" | null; onRemoved: (ids: string[]) => void }
) {
  // Untitled until a report is made from the request, as the header shows it.
  const reportTitle = useRequestStore((state) => (state.created ? state.fields.request : ""));
  const query = useRequestStore((state) => (state.created ? state.fields.request : ""));
  const rootId = useRequestStore((state) => state.reportId);
  const liveId = useLive((state) => state.report?.id ?? "");
  const report = `${rootId}|${liveId}`;
  const { number, status } = version;
  const tree = useMemo(
    () =>
      buildUiTree({
        rootId: liveId || rootId,
        query,
        version: { number, status },
        settings,
        reportTitle,
        widgets,
        layout,
        places,
        paths,
        labels: {
          page: m.page,
          canvas: m.canvas,
          row: m.row,
          untitledReport: m.untitledReport,
        },
      }),
    [liveId, rootId, query, number, status, reportTitle, widgets, layout, places, paths, settings]
  );
  // Dev mode itself: off until it is turned on.
  const [open, setOpen] = useState(false);
  // It follows the selection, and shows the product with nothing selected. Another level chosen in the panel
  // holds until something else is selected.
  const selectedKey = `${report}|${selected ? (selected.type === "page" ? selected.pageId : selected.instanceId) : ""}`;
  const [chosen, setChosen] = useState<{ key: string; level: UiTreeLevel } | null>(null);
  const pageId = selected === null ? null : selected.type === "page" ? selected.pageId : pageIdOf(tree, selected.instanceId);
  const levels: Record<UiTreeLevel, boolean> = { product: true, page: pageId !== null, widget: selected?.type === "widget" };
  const asked = chosen?.key === selectedKey && levels[chosen.level] ? chosen.level : (selected?.type ?? "product");
  const scope: UiTreeScope | null =
    asked === "product" ? null : asked === "page" && pageId !== null ? { type: "page", pageId } : selected;
  const level: UiTreeLevel = scope?.type ?? "product";
  // An edit belongs to the page or the widget it was made in, of that report. One that waits is still
  // there when the person comes back to it.
  const scopeKey = `${report}|${scope ? (scope.type === "page" ? scope.pageId : scope.instanceId) : ""}`;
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

  const node = scope ? scopeNode(tree, scope) : tree;
  // The whole product can be long, so it is written out only while it is looked at.
  const json = useMemo(() => (node && (open || node.entity_type !== "product") ? uiTreeJson(node) : ""), [node, open]);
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

  const copy = useCallback(async () => announce(await copyJson(text)), [text]);
  const download = useCallback(() => announce(downloadJson(text, fileName)), [text, fileName]);
  // The whole report, to take into another product (owner request 2026-12-24).
  const application = {
    copy: () => copyJson(uiTreeJson(tree)),
    download: () => downloadJson(uiTreeJson(tree), uiTreeFileName(tree.title)),
  };

  return {
    open,
    setOpen,
    level,
    /** The levels there are for what is selected. */
    levels,
    setLevel: (next: UiTreeLevel) => setChosen({ key: selectedKey, level: next }),
    /** Opens Dev mode on the whole product, from the application settings. */
    openProduct: () => {
      setChosen({ key: selectedKey, level: "product" });
      setOpen(true);
    },
    /** The product is read here: its settings and addresses have forms of their own, which check them. */
    readOnly: level === "product",
    /** Changes with the selection, so its tree starts folded as it should. */
    scopeKey,
    /** The sections and widgets of the page shown. Null for a widget. */
    counts:
      node?.entity_type === "page"
        ? { sections: node.sections.length, widgets: node.sections.reduce((n, section) => n + section.widgets.length, 0) }
        : null,
    productCounts: level === "product" ? tree.counts : null,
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
    application,
    note: note.text,
    announcement: note.tick % 2 === 0 ? note.text : `${note.text}​`,
  };
}

export type UiTreeState = ReturnType<typeof useUiTree>;
