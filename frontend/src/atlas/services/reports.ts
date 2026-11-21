import { apiFetch } from "./http";
import { seg, serve } from "./serve";
import type {
  EntityKind,
  Id,
  MoveWidgetInput,
  Page,
  ReportDetail,
  ReportListItem,
  VersionSummary,
} from "./types";

/** C1: the whole canvas draws from this one call. */
export function getReport(reportId: Id): Promise<ReportDetail> {
  return serve("reports", "getReport", () => apiFetch(`/reports/${seg(reportId)}`));
}

/** D1 */
export function listReports(cursor?: string): Promise<Page<ReportListItem>> {
  return serve("reports", "listReports", () => apiFetch("/reports", { query: { cursor } }));
}

/** D5, optional */
export function deleteReport(reportId: Id): Promise<void> {
  return serve("reports", "deleteReport", () => apiFetch(`/reports/${seg(reportId)}`, { method: "DELETE" }));
}

/** C6: reorder pages, or move a widget between pages, in one atomic call. */
export function patchReportLayout(reportId: Id, input: MoveWidgetInput): Promise<ReportDetail> {
  return serve("reports", "patchReportLayout", () =>
    apiFetch(`/reports/${seg(reportId)}/layout`, {
      method: "PATCH",
      body: input,
      rowVersion: input.baseRowVersion,
    })
  );
}

/** C14 / D2: version history for a report, page or widget. */
export function listVersions(kind: EntityKind, id: Id): Promise<VersionSummary[]> {
  return serve("reports", "listVersions", () => apiFetch(`/${kind}/${seg(id)}/versions`));
}

/** C27 / E1. 409 returns the current content if the draft moved on. */
export function finalise(kind: EntityKind, id: Id, baseRowVersion: number): Promise<VersionSummary> {
  return serve("reports", "finalise", () =>
    apiFetch(`/${kind}/${seg(id)}/finalise`, {
      method: "POST",
      body: { baseRowVersion },
      rowVersion: baseRowVersion,
    })
  );
}

/** C19: start the generate job. */
export function generateReport(reportId: Id): Promise<{ jobId: Id }> {
  return serve("reports", "generateReport", () => apiFetch(`/reports/${seg(reportId)}/generate`, { method: "POST" }));
}

/** C21 */
export function regenerateReport(reportId: Id): Promise<{ jobId: Id }> {
  return serve("reports", "regenerateReport", () =>
    apiFetch(`/reports/${seg(reportId)}/regenerate`, { method: "POST" })
  );
}
