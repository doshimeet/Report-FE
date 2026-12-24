// Documents for the chat (docs/api/data360-integration.md, section 9, F1 to F4). Uploaded documents
// are internal: they cannot feed a report marked for external publishing.
// No fixtures: in fixture mode the browser reads the file itself and keeps it for the tab.

import { LONG_CALL_MS, apiFetch } from "./http";
import { seg, serve } from "./serve";
import type { ApiDocument, DocumentPassage, Id } from "./types";

/** F1: the file as multipart, field "file". The backend extracts and indexes its text. */
export function uploadDocument(file: File): Promise<ApiDocument> {
  const form = new FormData();
  form.append("file", file);
  return serve("documents", "uploadDocument", () => apiFetch("/documents", { limitMs: LONG_CALL_MS, method: "POST", form }));
}

/** F2 */
export function listDocuments(): Promise<ApiDocument[]> {
  return serve("documents", "listDocuments", () => apiFetch("/documents"));
}

/** F2 */
export function getDocument(documentId: Id): Promise<ApiDocument> {
  return serve("documents", "getDocument", () => apiFetch(`/documents/${seg(documentId)}`));
}

/** F3: a soft delete, so Undo works. */
export function deleteDocument(documentId: Id): Promise<void> {
  return serve("documents", "deleteDocument", () => apiFetch(`/documents/${seg(documentId)}`, { method: "DELETE" }));
}

/** F4: passages for a question, each checked word for word by the backend. */
export function searchDocuments(input: { document_ids: Id[]; query: string; limit?: number }): Promise<DocumentPassage[]> {
  return serve("documents", "searchDocuments", () => apiFetch("/documents/search", { limitMs: LONG_CALL_MS, method: "POST", body: input }));
}
