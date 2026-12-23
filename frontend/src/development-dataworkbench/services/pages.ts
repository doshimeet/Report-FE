import { apiFetch } from "./http";
import { seg, serve } from "./serve";
import type { AddWidgetInput, AddedWidget, ApiPage, Id, PageLayoutInput, PageSummary, WidgetSummary } from "./types";

/** C2 */
export function getPage(pageId: Id): Promise<PageSummary> {
  return serve("pages", "getPage", () => apiFetch(`/pages/${seg(pageId)}`));
}

/** C4 */
export function addPage(reportId: Id): Promise<PageSummary> {
  return serve("pages", "addPage", () => apiFetch(`/reports/${seg(reportId)}/pages`, { method: "POST" }));
}

/** C5: layout only. Never creates a widget version. */
export function patchPageLayout(pageId: Id, layout: PageLayoutInput): Promise<ApiPage> {
  return serve("pages", "patchPageLayout", () =>
    apiFetch(`/pages/${seg(pageId)}/layout`, { method: "PATCH", body: layout })
  );
}

/** C10 */
export function deletePage(pageId: Id): Promise<void> {
  return serve("pages", "deletePage", () => apiFetch(`/pages/${seg(pageId)}`, { method: "DELETE" }));
}

/** C7: a widget at the end of the page. A job fills it, unless it is a text written by hand. */
export function addWidget(pageId: Id, input: AddWidgetInput): Promise<AddedWidget> {
  return serve("pages", "addWidget", () =>
    apiFetch("/widgets", { method: "POST", body: { page_id: pageId, ...input } })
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

/** Adds an empty page, as the API holds pages: before the page named, else after the last one. */
export function addReportPage(reportId: Id, page: { title: string; columns: number; before?: Id }): Promise<ApiPage> {
  return serve("pages", "addReportPage", () => apiFetch(`/reports/${seg(reportId)}/pages`, { method: "POST", body: page }));
}
