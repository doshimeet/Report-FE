import { apiFetch } from "./http";
import { seg, serve } from "./serve";
import type {
  ApiReport,
  ApiWidget,
  Id,
  JobAccepted,
  Proposal,
  WidgetDraftInput,
  WidgetDraftResponse,
  WidgetFlagsPatch,
  WidgetSummary,
} from "./types";

export function moveWidgetToSection(id: Id, sectionId: Id | null, beforeId?: Id): Promise<ApiReport> {
  return apiFetch(`/widgets/${seg(id)}/section`, { method: "PATCH", body: { section_id: sectionId, before_id: beforeId } });
}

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

/** C15: ask the assistant to change one widget. Returns a proposal and replaces nothing. */
export function assistWidget(widgetId: Id, instruction: string): Promise<Proposal> {
  return serve("widgets", "assistWidget", () =>
    apiFetch(`/widgets/${seg(widgetId)}/assist`, { method: "POST", body: { instruction } })
  );
}

/** C16 */
export function listProposals(widgetId: Id): Promise<Proposal[]> {
  return serve("widgets", "listProposals", () => apiFetch(`/widgets/${seg(widgetId)}/proposals`));
}

/** C17: replaces the draft. */
export function acceptProposal(proposalId: Id): Promise<WidgetDraftResponse> {
  return serve("widgets", "acceptProposal", () => apiFetch(`/proposals/${seg(proposalId)}/accept`, { method: "POST" }));
}

/** C18: stays in history. */
export function rejectProposal(proposalId: Id): Promise<void> {
  return serve("widgets", "rejectProposal", () => apiFetch(`/proposals/${seg(proposalId)}/reject`, { method: "POST" }));
}
