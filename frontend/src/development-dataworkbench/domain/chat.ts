// Types and FIXTURES for the document chat. Pure TypeScript.
// There is no chat endpoint yet, so replies are a keyword match over sample documents (R-37).
// Agents, models and verdicts will come from the server (R-02, R-26).

import type { ApiChange, ApiStep } from "@/development-dataworkbench/services";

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
      /** Why no AI model answered, as a code of the API. */
      modelNote?: string | null;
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
      /** What was done for the reply, as the API recorded it. */
      steps?: ApiStep[];
      /** Changes to the report beside the chat, for the person to apply. */
      changes?: ApiChange[];
      /** Messages ready to send. */
      suggestions?: string[];
      /** The last paragraph of the text, when it closes the reply. */
      closing?: string;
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
  /** The report on the server the chat is about. */
  reportId?: string | null;
  /** Its report is being made: nothing can be asked for yet. */
  preparing?: boolean;
  /** With the chats service live: the chat's id on the server, null until its first message is
   *  sent. Absent while the chat simulates. */
  remoteId?: string | null;
  /** Its messages have been read from the server. */
  loaded?: boolean;
}

export const UPLOAD_TYPES = ["txt", "md", "csv", "json", "pdf"];
export const UPLOAD_MAX_BYTES = 2_000_000;
