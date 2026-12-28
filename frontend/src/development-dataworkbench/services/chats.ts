// Chats (docs/api/data360-integration.md, section 8, H1 to H10). A chat belongs to the signed-in user.
// No fixtures: in fixture mode the chat store keeps its own simulation (state/chat-store.ts).

import { asType } from "@/development-dataworkbench/domain/as-type";
import { apiFetch, apiFetchBlob, apiStream } from "./http";
import { seg, serve } from "./serve";
import type { ApiError } from "./errors";
import type {
  ApiChat,
  ApiChatMessage,
  ChatEvent,
  ChatPatch,
  FromChatInput,
  FromChatResult,
  Id,
  Page,
} from "./types";

/** H1. One page of chats, newest first. */
export async function listChats(archived: boolean, cursor?: string): Promise<Page<ApiChat>> {
  const page = await serve("chats", "listChats", () =>
    apiFetch<{ items: ApiChat[]; next_cursor: string | null }>("/chats", { query: { archived, cursor } })
  );
  return { items: page.items, nextCursor: page.next_cursor };
}

/** H2. introduce: the chat starts with the request of its report and what was made from it. */
export function createChat(input: { report_id: Id | null; document_id: Id | null; introduce?: boolean }): Promise<ApiChat> {
  return serve("chats", "createChat", () => apiFetch("/chats", { method: "POST", body: input }));
}

/** H3: rename, archive, restore from the archive, or change its document. */
export function patchChat(chatId: Id, patch: ChatPatch): Promise<ApiChat> {
  return serve("chats", "patchChat", () => apiFetch(`/chats/${seg(chatId)}`, { method: "PATCH", body: patch }));
}

/** H4: a soft delete, so Undo works. */
export function deleteChat(chatId: Id): Promise<void> {
  return serve("chats", "deleteChat", () => apiFetch(`/chats/${seg(chatId)}`, { method: "DELETE" }));
}

/** H4: Undo of a delete. */
export function restoreChat(chatId: Id): Promise<ApiChat> {
  return serve("chats", "restoreChat", () => apiFetch(`/chats/${seg(chatId)}/restore`, { method: "POST" }));
}

/** H5 */
export function getChatMessages(chatId: Id): Promise<ApiChatMessage[]> {
  return serve("chats", "getChatMessages", () => apiFetch(`/chats/${seg(chatId)}/messages`));
}

/** H6: sends a message. The reply comes on its own stream (subscribeReply). */
export function sendChatMessage(chatId: Id, input: { text: string; document_id: Id | null }): Promise<{ message_id: Id }> {
  return serve("chats", "sendChatMessage", () =>
    apiFetch(`/chats/${seg(chatId)}/messages`, { method: "POST", body: input })
  );
}

/**
 * H6: the reply's stream. OPEN (Q-D5): a separate events URL is assumed, as for jobs; if the POST
 * itself streams, only this function changes. Returns a stop function.
 */
export function subscribeReply(
  chatId: Id,
  messageId: Id,
  onEvent: (event: ChatEvent) => void,
  onClose: (error: ApiError | null) => void
): () => void {
  return apiStream(
    `/chats/${seg(chatId)}/messages/${seg(messageId)}/events`,
    (raw) => {
      try {
        onEvent({ event: raw.event, data: JSON.parse(raw.data, asType) } as ChatEvent);
      } catch {
        // Not JSON: an event this client does not know. Skipped.
      }
    },
    onClose
  );
}

/** H7: clears the messages and keeps the chat. */
export function clearChatMessages(chatId: Id): Promise<void> {
  return serve("chats", "clearChatMessages", () =>
    apiFetch(`/chats/${seg(chatId)}/messages`, { method: "DELETE" })
  );
}

/** H8: ends the reply. The message is saved with status "stopped". */
export function stopReply(chatId: Id, messageId: Id): Promise<void> {
  return serve("chats", "stopReply", () =>
    apiFetch(`/chats/${seg(chatId)}/messages/${seg(messageId)}/stop`, { method: "POST" })
  );
}

/** H9 */
export function exportChat(chatId: Id, format: "md" | "txt"): Promise<Blob> {
  return serve("chats", "exportChat", () => apiFetchBlob(`/chats/${seg(chatId)}/export`, { query: { format } }));
}

/** H10: Add to report. `reportId` "new" makes a report from the chat's request. */
export function addFromChat(reportId: Id | "new", input: FromChatInput): Promise<FromChatResult> {
  return serve("chats", "addFromChat", () =>
    apiFetch(`/reports/${seg(reportId)}/widgets/from-chat`, { method: "POST", body: input })
  );
}
