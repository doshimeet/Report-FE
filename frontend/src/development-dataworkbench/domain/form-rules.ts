// What each answer of the guided report may be (owner request 2026-12-22: the form is controlled). Pure
// TypeScript (R-28). The model writes the report from these answers, so each one is checked before it is sent.

import { parseEconomies, parseIndicators, parseToneLength, type RequestFields } from "./request";

/** The longest texts, in characters, and the most of each list. PROPOSED (R-35); the API takes at least as much. */
export const FORM_LIMITS = { request: 1000, role: 120, audience: 120, economies: 50, indicators: 10 } as const;

/** The readers offered as choices. Any other one is typed under Custom. */
export const AUDIENCES: readonly string[] = [
  "Policymakers",
  "Government officials",
  "Development partners",
  "Senior management",
  "Researchers",
  "Investors",
  "Journalists",
  "The general public",
];

export type FormProblem =
  | "request"
  | "requestShort"
  | "requestLong"
  | "requestTopic"
  | "role"
  | "audience"
  | "toneLength"
  | "economies"
  | "economiesTwo"
  | "economiesMany"
  | "period"
  | "indicators"
  | "indicatorsMany";

/** At least two words with letters in them: "asdf" or "12345" asks for no report. */
const saysSomething = (text: string) => (text.match(/\p{L}{2,}/gu) ?? []).length >= 2;
const isText = (text: string) => /\p{L}{2,}/u.test(text);

export function requestProblem(request: string): FormProblem | null {
  if (request.trim() === "") return "request";
  if (request.trim().length > FORM_LIMITS.request) return "requestLong";
  return saysSomething(request) ? null : "requestShort";
}

export function readerProblem({ personaId, role, audience, toneLength }: RequestFields): FormProblem | null {
  if (personaId === "custom" && !isText(role ?? "")) return "role";
  if (!isText(audience)) return "audience";
  const { tone, length } = parseToneLength(toneLength);
  return tone && length ? null : "toneLength";
}

export function scopeProblem({ reportTypeId, economies, period, indicators }: RequestFields): FormProblem | null {
  const places = parseEconomies(economies).length;
  if (places === 0) return "economies";
  if (places === 1 && reportTypeId === "comparative-analysis") return "economiesTwo";
  if (places > FORM_LIMITS.economies) return "economiesMany";
  if (!/\d{4}/.test(period)) return "period";
  const figures = parseIndicators(indicators).length;
  if (figures === 0) return "indicators";
  return figures > FORM_LIMITS.indicators ? "indicatorsMany" : null;
}
