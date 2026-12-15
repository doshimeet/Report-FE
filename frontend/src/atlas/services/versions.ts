import { apiFetch, apiFetchBlob } from "./http";
import { seg, serve } from "./serve";
import type { ExportAccepted, ExportStatus, Id, VersionCost, VersionSummary } from "./types";

/** D3 */
export function getVersion(versionId: Id): Promise<VersionSummary> {
  return serve("versions", "getVersion", () => apiFetch(`/versions/${seg(versionId)}`));
}

/** D4: opens an earlier version for editing. Creates a new draft and returns the report id. */
export function openVersion(versionId: Id): Promise<{ reportId: Id }> {
  return serve("versions", "openVersion", () => apiFetch(`/versions/${seg(versionId)}/open`, { method: "POST" }));
}

/** F1 */
export function getVersionCost(versionId: Id): Promise<VersionCost> {
  return serve("versions", "getVersionCost", () => apiFetch(`/versions/${seg(versionId)}/cost`));
}

/** H1: starts the export job of a version. Its file is there once the job has succeeded. */
export function startExport(versionId: Id): Promise<ExportAccepted> {
  return serve("versions", "startExport", () => apiFetch(`/versions/${seg(versionId)}/exports`, { method: "POST" }));
}

/** H2 */
export function getExport(exportId: Id): Promise<ExportStatus> {
  return serve("versions", "getExport", () => apiFetch(`/exports/${seg(exportId)}`));
}

/** H3: the PDF bytes. 409 until the export job has succeeded. */
export function downloadExport(exportId: Id): Promise<Blob> {
  return serve("versions", "downloadExport", () => apiFetchBlob(`/exports/${seg(exportId)}/download`));
}

export function getExportEvidence(versionId: Id): Promise<Record<Id, { label: string; url: string }[]>> {
  return serve("versions", "getExportEvidence", () => apiFetch(`/versions/${seg(versionId)}/evidence-links`));
}
