import { apiFetch } from "./http";
import { seg, serve } from "./serve";
import type { AddWidgetInput, Id, PageLayout, PageSummary, WidgetSummary } from "./types";

/** C2 */
export function getPage(pageId: Id): Promise<PageSummary> {
  return serve("pages", "getPage", () => apiFetch(`/pages/${seg(pageId)}`));
}

/** C4 */
export function addPage(reportId: Id): Promise<PageSummary> {
  return serve("pages", "addPage", () => apiFetch(`/reports/${seg(reportId)}/pages`, { method: "POST" }));
}

/** C5: layout only. Never creates a widget version. */
export function patchPageLayout(pageId: Id, layout: PageLayout, rowVersion: number): Promise<PageSummary> {
  return serve("pages", "patchPageLayout", () =>
    apiFetch(`/pages/${seg(pageId)}/layout`, { method: "PATCH", body: layout, rowVersion })
  );
}

/** C10 */
export function deletePage(pageId: Id): Promise<void> {
  return serve("pages", "deletePage", () => apiFetch(`/pages/${seg(pageId)}`, { method: "DELETE" }));
}

/** C7 */
export function addWidget(pageId: Id, input: AddWidgetInput): Promise<WidgetSummary> {
  return serve("pages", "addWidget", () =>
    apiFetch(`/pages/${seg(pageId)}/widgets`, { method: "POST", body: input })
  );
}

/** C8: undoable. */
export function deleteWidget(pageId: Id, widgetId: Id): Promise<void> {
  return serve("pages", "deleteWidget", () =>
    apiFetch(`/pages/${seg(pageId)}/widgets/${seg(widgetId)}`, { method: "DELETE" })
  );
}

/** C9: undo a delete. */
export function restoreWidget(pageId: Id, widgetId: Id): Promise<WidgetSummary> {
  return serve("pages", "restoreWidget", () =>
    apiFetch(`/pages/${seg(pageId)}/widgets/${seg(widgetId)}/restore`, { method: "POST" })
  );
}
