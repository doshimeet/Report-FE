import { useCallback, useMemo, useState } from "react";

import { depthIdsInReport, reportWidgetFrom, type DepthWidget } from "@/development-dataworkbench/demo/depth-widgets";
import { createWidgetId } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";
import { getWidgetDefinition } from "@/development-dataworkbench/registries/widget-registry";
import { useDraftStore } from "@/development-dataworkbench/state/draft-store";

// "Add to report" from In depth (owner request 2026-12-10): the widget joins the end of the report
// in the draft store, which the Report builder section draws, so it shows there without leaving the
// page. Which widgets are in the report is read from the store, so deleting one on the canvas turns
// its button back to "Add to report". The status is said politely (R-19).
export function useAddToReport() {
  const widgets = useDraftStore((state) => state.widgets);
  const addWidget = useDraftStore((state) => state.addWidget);
  const [status, setStatus] = useState("");
  const added = useMemo(() => depthIdsInReport(widgets), [widgets]);

  const add = useCallback(
    (widget: DepthWidget) => {
      const definition = getWidgetDefinition(widget.content.kind);
      const existing = useDraftStore.getState().widgets;
      addWidget(
        reportWidgetFrom(widget, definition.create(), definition.defaultSize ?? "half", existing, createWidgetId())
      );
      setStatus(messages.depth.addedStatus(widget.title));
    },
    [addWidget]
  );

  return { added, add, status };
}
