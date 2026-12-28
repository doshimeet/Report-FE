import { LONG_CALL_MS, apiFetch } from "./http";
import type { AppSettings } from "@/development-dataworkbench/domain/app-settings";
import { seg, serve } from "./serve";
import type {
  ApiReport,
  ApiReportListItem,
  ApiVersion,
  EntityKind,
  Id,
  JobAccepted,
  MoveWidgetInput,
  OutlinePage,
  Page,
  ReportDetail,
  ReportListItem,
  SectionsInput,
  SectionsSaved,
  Suggestion,
  VersionSummary,
} from "./types";

/** C1: the whole canvas draws from this one call. */
export function getReport(reportId: Id): Promise<ApiReport> {
  return serve("reports", "getReport", () => apiFetch(`/reports/${seg(reportId)}`));
}

/** Another title for the report. A finalised one keeps its own (409). */
export function patchReportTitle(reportId: Id, title: string): Promise<ApiReport> {
  return serve("reports", "patchReportTitle", () => apiFetch(`/reports/${seg(reportId)}`, { method: "PATCH", body: { title } }));
}

/**
 * D1. The API sends the whole list, newest first, with no pages yet: it comes back as one page, so
 * the screen needs no change once the API pages it (the cursor is passed through).
 */
export function listReports(cursor?: string): Promise<Page<ReportListItem>> {
  return serve("reports", "listReports", async () => {
    const answer = await apiFetch<ApiReportListItem[] | { items: ApiReportListItem[]; next_cursor?: string | null }>(
      "/reports",
      { query: { cursor } }
    );
    const items = Array.isArray(answer) ? answer : answer.items;
    return {
      items: items.map((report) => ({
        id: report.id,
        title: report.title,
        status: report.status,
        updatedAt: report.updated_at,
        // A report never generated has no count: no numbers yet.
        verified: report.verified ?? { n: 0, m: 0 },
      })),
      nextCursor: Array.isArray(answer) ? null : (answer.next_cursor ?? null),
    };
  });
}

/** D5, optional */
export function deleteReport(reportId: Id): Promise<void> {
  return serve("reports", "deleteReport", () => apiFetch(`/reports/${seg(reportId)}`, { method: "DELETE" }));
}

/** The settings of the application the report is published as, all of them at once. */
export function putSettings(reportId: Id, settings: AppSettings): Promise<AppSettings> {
  return serve("reports", "putSettings", () => apiFetch(`/reports/${seg(reportId)}/settings`, { method: "PUT", body: settings }));
}

/** The IDs of the pages and the sections of the canvas, by widget, and the address of each page. It makes no new
 *  version of the report. */
export function putPlaces(
  reportId: Id,
  input: { places: NonNullable<ApiReport["places"]>; page_paths?: NonNullable<ApiReport["page_paths"]> }
): Promise<void> {
  return serve("reports", "putPlaces", () => apiFetch(`/reports/${seg(reportId)}/places`, { method: "PUT", body: input }));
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

/** C27 / E1: closes the report and returns its new version. 409 unless the report is a draft. */
export function finalise(reportId: Id): Promise<ApiVersion> {
  return serve("reports", "finalise", () => apiFetch(`/reports/${seg(reportId)}/finalise`, { limitMs: LONG_CALL_MS, method: "POST" }));
}

/** Start the plan job, which proposes the pages and widgets of the report. */
export function planReport(reportId: Id): Promise<JobAccepted> {
  return serve("reports", "planReport", () => apiFetch(`/reports/${seg(reportId)}/outline`, { method: "POST" }));
}

/** Save the outline: every page in order, each with its widgets in order. A widget left out is deleted. */
export function saveOutline(reportId: Id, pages: OutlinePage[], rowVersion: number): Promise<ApiReport> {
  return serve("reports", "saveOutline", () =>
    apiFetch(`/reports/${seg(reportId)}/outline`, { method: "PUT", body: { row_version: rowVersion, pages } })
  );
}

/** C19: start the generate job. 409 unless the report is in outline. */
export function generateReport(reportId: Id): Promise<JobAccepted> {
  return serve("reports", "generateReport", () => apiFetch(`/reports/${seg(reportId)}/generate`, { method: "POST" }));
}

/** Puts the sections of a draft around its widgets, in order, and has the new ones written. 409 while a job runs on it. */
export function saveSections(reportId: Id, input: SectionsInput): Promise<SectionsSaved> {
  return serve("reports", "saveSections", () => apiFetch(`/reports/${seg(reportId)}/sections`, { limitMs: LONG_CALL_MS, method: "PUT", body: input }));
}

/** Asks the AI model which widgets are worth adding to a draft. The job ends with a list to read. */
export function startSuggestions(reportId: Id): Promise<JobAccepted> {
  return serve("reports", "startSuggestions", () => apiFetch(`/reports/${seg(reportId)}/suggestions`, { method: "POST" }));
}

/** What the last run suggested, without what the report has since taken. */
export function listSuggestions(reportId: Id): Promise<Suggestion[]> {
  return serve("reports", "listSuggestions", () => apiFetch(`/reports/${seg(reportId)}/suggestions`));
}

/** C21 */
export function regenerateReport(reportId: Id): Promise<{ jobId: Id }> {
  return serve("reports", "regenerateReport", () =>
    apiFetch(`/reports/${seg(reportId)}/regenerate`, { method: "POST" })
  );
}
