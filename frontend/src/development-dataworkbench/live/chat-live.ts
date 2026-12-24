// The chat's connection to the API (docs/api/data360-integration.md, sections 8 and 9). Switched on
// with the chats service (NEXT_PUBLIC_API_LIVE=chats, or all). The chat store keeps its own
// simulation while it is off, so the screens work the same either way.

import type { Chat, ChatDocument, ChatMessage } from "@/development-dataworkbench/domain/chat";
import { EMPTY_REQUEST, formatMonths, formatPeriod, type RequestFields } from "@/development-dataworkbench/domain/request";
import { messages } from "@/development-dataworkbench/platform/messages";
import {
  isLive,
  type ApiChat,
  type ApiChatMessage,
  type ApiDocument,
  type ParsedFields,
} from "@/development-dataworkbench/services";

import { toModel } from "./widget-model";

export const CHAT_LIVE = isLive("chats");
export const DOCUMENTS_LIVE = isLive("documents");

const LIST = new Intl.ListFormat("en-GB", { type: "conjunction" });
const t = messages.chatPage.live;

/** The text for a failed reply, by the code the backend sent. */
export function failureText(code: string | null | undefined): string {
  return (code && t.failed[code]) || t.failed.other;
}

/** A chat from the list (H1), before its messages are read. */
export function chatOf(api: ApiChat): Chat {
  return {
    id: api.id,
    remoteId: api.id,
    reportId: api.report_id,
    loaded: false,
    title: api.title,
    documentId: api.document_id,
    updatedAt: Date.parse(api.updated_at) || Date.now(),
    archived: api.archived,
    draft: "",
    report: null,
    messages: [],
  };
}

/** The request behind an answer, in the fields the report form reads. */
export function fieldsOf(parsed: ParsedFields): RequestFields {
  const facts = {
    economies: LIST.format(parsed.economies.map((economy) => economy.name)),
    indicators: LIST.format(parsed.indicators.map((indicator) => indicator.name)),
    period: !parsed.period
      ? ""
      : parsed.period.from_month && parsed.period.to_month
        ? formatMonths({ from: parsed.period.from, to: parsed.period.to, fromMonth: parsed.period.from_month, toMonth: parsed.period.to_month })
        : formatPeriod(parsed.period.from, parsed.period.to),
  };
  return {
    ...EMPTY_REQUEST,
    request: messages.chatPage.plan.request(facts),
    economies: parsed.economies.map((economy) => economy.name).join(", "),
    // Indicator names often hold a comma, so they are kept apart with semicolons.
    indicators: parsed.indicators.map((indicator) => indicator.name).join("; "),
    period: facts.period,
  };
}

/** A message as the API holds it (H5, or H6's done event), as the chat draws it. */
export function messageOf(api: ApiChatMessage): ChatMessage {
  const at = Date.parse(api.at) || Date.now();
  if (api.role === "user") return { id: api.id, role: "user", at, text: api.text };
  const failed = api.status === "failed";
  const added = Object.fromEntries(
    Object.entries(api.added ?? {}).map(([id, places]) => [
      id,
      places.map((place) => ({ reportId: place.report_id, widgetId: place.widget_id })),
    ])
  );
  return {
    id: api.id,
    role: "assistant",
    at,
    agent: api.agent,
    // Null on the first message of a report's chat, which is no reply.
    model: api.model ?? "",
    modelNote: api.model_note,
    // A reply that failed says why, and offers Try again like a stopped one.
    text: failed ? failureText(api.error?.code) : api.text,
    quotes: api.quotes.map((quote) => ({ text: quote.text, source: quote.source, verdict: quote.verdict })),
    ...(api.widgets.length > 0 && api.request
      ? { widgets: api.widgets.map((widget, index) => toModel(widget, index, false)), fields: fieldsOf(api.request) }
      : {}),
    added,
    question: api.question ?? undefined,
    steps: api.steps ?? [],
    changes: api.changes ?? [],
    suggestions: api.suggestions ?? [],
    closing: api.closing ?? undefined,
    status: api.status === "failed" ? "stopped" : api.status,
  };
}

/** A document from the API (F1, F2). Its text stays on the server: the backend reads and quotes it. */
export function documentOf(api: ApiDocument): ChatDocument {
  return { id: api.id, name: api.name, type: api.type.toUpperCase(), content: "" };
}
