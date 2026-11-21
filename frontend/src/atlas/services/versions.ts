import { apiFetch, apiFetchBlob } from "./http";
import { seg, serve } from "./serve";
import type { ExportStatus, Id, VersionCost, VersionSummary } from "./types";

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

/** H1: finalised versions only. A draft returns 409 not_finalised. */
export function startExport(versionId: Id): Promise<{ id: Id }> {
  return serve("versions", "startExport", () => apiFetch(`/versions/${seg(versionId)}/exports`, { method: "POST" }));
}

/** H2 */
export function getExport(exportId: Id): Promise<ExportStatus> {
  return serve("versions", "getExport", () => apiFetch(`/exports/${seg(exportId)}`));
}

/** H3: the PDF bytes. OPEN: the server may return a short-lived signed URL instead. */
export function downloadExport(exportId: Id): Promise<Blob> {
  return serve("versions", "downloadExport", () => apiFetchBlob(`/exports/${seg(exportId)}/file`));
}
