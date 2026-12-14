// Types and FIXTURES for the document chat. Pure TypeScript.
// There is no chat endpoint yet, so replies are a keyword match over sample documents (R-37).
// Agents, models and verdicts will come from the server (R-02, R-26).

import type { RequestQuestion } from "./report-plan";
import type { RequestFields } from "./request";
import type { WidgetModel } from "./widget";

export interface ChatDocument {
  id: string;
  name: string;
  type: string;
  /** Empty when the browser did not read the file (PDF). */
  content: string;
}

export interface ChatQuote {
  text: string;
  source: string;
  /** The server's verdict. The UI only displays it (R-02). */
  verdict: "verified" | null;
}

export type ChatMessage =
  | { id: string; role: "user"; at: number; text: string }
  | {
      id: string;
      role: "assistant";
      at: number;
      agent: string;
      model: string;
      text: string;
      quotes: ChatQuote[];
      /** The data the reply answers with, as widgets, and the request they were made from. Each can
       *  be added to a report. */
      widgets?: WidgetModel[];
      fields?: RequestFields;
      /** Where each widget was added, by its id here: the report, and its own id there. */
      added?: Record<string, { reportId: string; widgetId: string }[]>;
      /** The person asked for their report: the reply opens it beside the chat, or links to the
       *  workspace. */
      report?: "view" | "edit";
      /** What the reply asks for, with suggested answers, while the request is incomplete. */
      question?: RequestQuestion;
      status: "streaming" | "done" | "stopped";
    };

export interface Chat {
  id: string;
  /** Empty title means a chat with no question yet. */
  title: string;
  documentId: string | null;
  updatedAt: number;
  archived: boolean;
  draft: string;
  /** The report the chat was started beside, whose economies and years hold until others are named. */
  report: Pick<RequestFields, "economies" | "period"> | null;
  messages: ChatMessage[];
  /** With the chats service live: the chat's id on the server, null until its first message is
   *  sent. Absent while the chat simulates. */
  remoteId?: string | null;
  /** Its messages have been read from the server. */
  loaded?: boolean;
}

export const CHAT_AGENTS = ["Document synthesis (sample)", "Indicator extraction (sample)", "Citation audit (sample)"];
export const CHAT_MODELS = ["Standard model (sample)", "Fast model (sample)", "Long-document model (sample)"];

export const UPLOAD_TYPES = ["txt", "md", "csv", "json", "pdf"];
export const UPLOAD_MAX_BYTES = 2_000_000;

export const SAMPLE_DOCUMENTS: ChatDocument[] = [
  {
    id: "sample-economy",
    name: "Kenya economy notes (sample)",
    type: "PDF",
    content:
      "Real GDP growth stayed resilient between 2019 and 2023 despite global supply shocks. Services and agriculture anchored the output recovery. Diaspora remittances rose in 2023 alongside a narrowing current account deficit.",
  },
  {
    id: "sample-fiscal",
    name: "Fiscal outlook brief (sample)",
    type: "CSV",
    content:
      "The brief covers public debt sustainability, primary balance targets and domestic revenue reforms. External concessional financing is scheduled for 2024 through 2026.",
  },
];

const STOP_WORDS = new Set(["what", "which", "this", "that", "with", "from", "between", "about", "does", "have", "the", "and", "how", "did", "document"]);

/** The sentences that share most words with the question, at most two. Stands in for the backend. */
export function findPassages(query: string, documents: ChatDocument[]): ChatQuote[] {
  const words = (query.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []).filter((w) => !STOP_WORDS.has(w));
  return documents
    .flatMap((d) =>
      d.content.split(/(?<=[.!?])\s+/).map((text) => ({
        text,
        document: d,
        // From the start of a word, so "cover" does not find "recovery".
        score: words.filter((w) => (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).some((t) => t.startsWith(w))).length,
      }))
    )
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map(({ text, document }) => ({
      text,
      source: document.name,
      // Fixture verdict: only the built-in samples are marked.
      verdict: document.id.startsWith("sample-") ? "verified" : null,
    }));
}
