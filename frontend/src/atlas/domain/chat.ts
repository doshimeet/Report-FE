// Types and FIXTURES for the document chat. Pure TypeScript.
// There is no chat endpoint yet, so replies are a keyword match over sample documents (R-37).
// Agents, models and verdicts will come from the server (R-02, R-26).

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
  messages: ChatMessage[];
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
        score: words.filter((w) => text.toLowerCase().includes(w)).length,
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
