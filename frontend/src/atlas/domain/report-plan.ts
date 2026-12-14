// Pure TypeScript: no React, no strings (R-28, R-23).
//
// The pages suggested for a request, and the shapes of the request a chat reads (reviewer feedback
// 2026-12-12). PROPOSED (R-35): the backend's outline step will make these choices. The demo chat's
// reading of messages is in demo/chat-request.ts.

import type { PageTemplateId } from "./page-template";
import { parseToneLength, type RequestFields } from "./request";

// The templates that suit each report type, best first.
const BY_TYPE: Record<string, readonly PageTemplateId[]> = {
  "country-profile": ["header-charts", "key-figures", "data-table", "text-chart", "text"],
  "comparative-analysis": ["header-charts", "data-table", "text-chart", "key-figures", "chart"],
  "thematic-brief": ["text", "text-chart", "text-diagram", "key-figures", "chart"],
  "from-scratch": ["header-charts", "text", "data-table", "text-chart"],
};

// The page each persona needs most: it comes second, after the opening page.
const BY_PERSONA: Record<string, PageTemplateId> = {
  economist: "key-figures",
  "data-analyst": "data-table",
  "policy-specialist": "text",
  researcher: "text-chart",
};

const PAGES_BY_LENGTH: Record<string, number> = { Short: 2, Medium: 3, Long: 4 };

/** The pages suggested for a request, in page order: from its type, its persona and its length. */
export function suggestTemplates(
  fields: Pick<RequestFields, "reportTypeId" | "personaId" | "toneLength">
): PageTemplateId[] {
  const [first, ...rest] = BY_TYPE[fields.reportTypeId] ?? BY_TYPE["country-profile"];
  const favourite = BY_PERSONA[fields.personaId];
  const ranked = new Set([first, ...(favourite ? [favourite] : []), ...rest]);
  return [...ranked].slice(0, PAGES_BY_LENGTH[parseToneLength(fields.toneLength).length] ?? 3);
}

/** What a report needs before it can be planned (owner request 2026-12-12), in the order asked. */
export const REQUEST_TOPICS = ["economies", "indicators", "period"] as const;
export type RequestTopic = (typeof REQUEST_TOPICS)[number];

/** What the chat answers once nothing is missing. `assumed` lists the topics the person left to the
 *  assistant, `fromReport` the ones taken from the report the chat sits beside. */
export interface DataRequest {
  fields: RequestFields;
  assumed: RequestTopic[];
  fromReport: RequestTopic[];
  /** Some of the years asked for have no data, so the period was cut to those that do. */
  limited: boolean;
}

/** The next question of the chat, with answers to choose from. */
export interface RequestQuestion {
  topic: RequestTopic;
  suggestions: string[];
  /** The last message added nothing the chat could read, so the question is asked again. */
  unclear: boolean;
}

/** What the messages say so far: a data request when nothing is missing, otherwise the next question. */
export interface ChatRequest {
  fields: RequestFields;
  data: DataRequest | null;
  question: RequestQuestion | null;
  /** The answers have moved on from the first message, so it no longer describes the report. */
  restated: boolean;
}
