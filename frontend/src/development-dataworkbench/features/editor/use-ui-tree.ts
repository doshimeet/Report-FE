import { useCallback, useMemo, useState } from "react";

import type { LayoutResult } from "@/development-dataworkbench/domain/layout";
import { buildUiTree, uiTreeFileName, uiTreeJson, type UiTreeVersion } from "@/development-dataworkbench/domain/ui-tree";
import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";
import { ROUTES } from "@/development-dataworkbench/platform/routes";
import { useRequestStore } from "@/development-dataworkbench/state/request-store";

const m = messages.uiTree;

// The report as nested JSON (owner request 2026-12-11), derived from the same widgets and layout the
// canvas draws, so any widget change shows in it at once. Copy and download live here so the panel
// stays presentational (R-27).
export function useUiTree(widgets: WidgetModel[], layout: LayoutResult, version: UiTreeVersion) {
  // Untitled until a report is made from the request, as the header shows it.
  const reportTitle = useRequestStore((state) => (state.created ? state.fields.request : ""));
  const query = useRequestStore((state) => (state.created ? state.fields.request : ""));
  const rootId = useRequestStore((state) => state.reportId);
  const { number, status } = version;
  const [open, setOpen] = useState(false);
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
  const fileName = uiTreeFileName(tree.title);

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(json);
      announce(m.copied);
    } catch {
      announce(m.copyFailed);
    }
  }, [json]);

  const download = useCallback(() => {
    const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
    announce(m.downloaded(fileName));
  }, [json, fileName]);

  return {
    open,
    setOpen,
    tree,
    json,
    copy,
    download,
    announcement: note.tick % 2 === 0 ? note.text : `${note.text}​`,
  };
}

export type UiTreeState = ReturnType<typeof useUiTree>;
