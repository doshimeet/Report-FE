// SAMPLE ONLY (R-37). The simulated chat: its agent and model lists, its built-in documents and the
// keyword search that stands in for the backend's passage search. Live chat uses none of this.

import type { ChatDocument, ChatQuote } from "@/development-dataworkbench/domain/chat";

export const CHAT_AGENTS = ["Document synthesis (sample)", "Indicator extraction (sample)", "Citation audit (sample)"];
export const CHAT_MODELS = ["Standard model (sample)", "Fast model (sample)", "Long-document model (sample)"];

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
