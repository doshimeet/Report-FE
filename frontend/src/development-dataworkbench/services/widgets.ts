import { apiFetch } from "./http";
import { seg, serve } from "./serve";
import type {
  ApiWidget,
  ApiWidgetLayout,
  ComputeQuery,
  ElementSlot,
  ElementsChanged,
  Id,
  JobAccepted,
  Proposal,
  WidgetDraftInput,
  WidgetDraftResponse,
  WidgetFlagsPatch,
  WidgetSummary,
} from "./types";

/** C3 */
export function getWidget(widgetId: Id): Promise<WidgetSummary> {
  return serve("widgets", "getWidget", () => apiFetch(`/widgets/${seg(widgetId)}`));
}

/** C11 */
export function getWidgetDraft(widgetId: Id): Promise<WidgetDraftResponse> {
  return serve("widgets", "getWidgetDraft", () => apiFetch(`/widgets/${seg(widgetId)}/draft`));
}

/** C12: an edit, with the row version it was based on. The reply is the widget, checked again. */
export function saveWidgetDraft(widgetId: Id, draft: WidgetDraftInput, rowVersion: number): Promise<ApiWidget> {
  return serve("widgets", "saveWidgetDraft", () =>
    apiFetch(`/widgets/${seg(widgetId)}/draft`, { method: "PATCH", body: { row_version: rowVersion, ...draft } })
  );
}

/** C13: non-content flags such as hidden. */
export function patchWidget(widgetId: Id, patch: WidgetFlagsPatch, rowVersion: number): Promise<WidgetSummary> {
  return serve("widgets", "patchWidget", () =>
    apiFetch(`/widgets/${seg(widgetId)}`, { method: "PATCH", body: patch, rowVersion })
  );
}

/** C20: regenerate one widget. Also the retry after a failure. */
export function regenerateWidget(widgetId: Id): Promise<JobAccepted> {
  return serve("widgets", "regenerateWidget", () => apiFetch(`/widgets/${seg(widgetId)}/regenerate`, { method: "POST" }));
}

/** C15: ask the AI model to change one widget. The job ends with a proposal on the widget and replaces nothing. */
export function assistWidget(widgetId: Id, instruction: string): Promise<JobAccepted> {
  return serve("widgets", "assistWidget", () =>
    apiFetch(`/widgets/${seg(widgetId)}/assist`, { method: "POST", body: { instruction } })
  );
}

/** C16 */
export function listProposals(widgetId: Id): Promise<Proposal[]> {
  return serve("widgets", "listProposals", () => apiFetch(`/widgets/${seg(widgetId)}/proposals`));
}

/** C17: puts the proposal in place. 409 when the widget changed since it was made. */
export function acceptProposal(proposalId: Id): Promise<ApiWidget> {
  return serve("widgets", "acceptProposal", () => apiFetch(`/proposals/${seg(proposalId)}/accept`, { method: "POST" }));
}

/** C18: stays in history. */
export function rejectProposal(proposalId: Id): Promise<Proposal> {
  return serve("widgets", "rejectProposal", () => apiFetch(`/proposals/${seg(proposalId)}/reject`, { method: "POST" }));
}

/** Adds, moves and takes out the elements of a widget. A new element with data is filled by a job. */
export function changeWidgetElements(widgetId: Id, elements: ElementSlot[], rowVersion: number): Promise<ElementsChanged> {
  return serve("widgets", "changeWidgetElements", () =>
    apiFetch(`/widgets/${seg(widgetId)}/elements`, { method: "PUT", body: { row_version: rowVersion, elements } })
  );
}

/** What a widget shows in place of the figures of an element, or null for its own figures again. It makes no new version of the widget. */
export function setWidgetComputation(widgetId: Id, elementId: Id | null, computation: ComputeQuery | null): Promise<ApiWidget> {
  return serve("widgets", "setWidgetComputation", () =>
    apiFetch(`/widgets/${seg(widgetId)}/computation`, { method: "PUT", body: { element_id: elementId, computation } })
  );
}

/** The layout of one widget, such as its height. It makes no new version of the widget. */
export function setWidgetLayout(widgetId: Id, layout: ApiWidgetLayout): Promise<ApiWidget> {
  return serve("widgets", "setWidgetLayout", () => apiFetch(`/widgets/${seg(widgetId)}`, { method: "PATCH", body: { layout } }));
}
