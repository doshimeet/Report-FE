import { buildQuestions, resolveEconomies } from "@/development-dataworkbench/demo/clarify";
import { LONG_CALL_MS, apiFetch } from "./http";
import { seg, serve } from "./serve";
import type {
  ApiReport,
  ClarifyAnswer,
  ClarifyResponse,
  CreateReportInput,
  EconomyMatch,
  FormChange,
  FormPlan,
  FormSuggestions,
  IndicatorMatch,
  NewReportInput,
  ParseInput,
  ParseResult,
  SuggestInput,
} from "./types";

/** Start a report (modal, step 1). Returns the whole report, in status intake. */
export function createReport(input: NewReportInput): Promise<ApiReport> {
  return serve("intake", "createReport", () => apiFetch("/reports", { method: "POST", body: input }));
}

/** Clarifying questions (modal, step 2). */
export function clarifyReport(reportId: string, input: CreateReportInput): Promise<ClarifyResponse> {
  return serve(
    "intake",
    "clarifyReport",
    () => apiFetch(`/reports/${seg(reportId)}/clarify`, { limitMs: LONG_CALL_MS, method: "POST", body: input }),
    () => ({
      questions: buildQuestions(input.fields),
      resolved: resolveEconomies(input.fields.economies).map((item) => ({
        kind: "economy" as const,
        name: item.name,
        code: item.code ?? null,
      })),
    })
  );
}

export function answerClarifications(reportId: string, answers: ClarifyAnswer[]): Promise<void> {
  return serve("intake", "answerClarifications", () =>
    apiFetch(`/reports/${seg(reportId)}/clarify/answers`, { method: "POST", body: { answers } })
  );
}

/** What the model made of typed texts. available is false when no model is set up or it did not answer. */
export interface CorrectedTexts {
  available: boolean;
  texts: Record<string, string>;
  /** False when the text named "request" asks for something other than a data report. Null or absent: not judged. */
  on_topic?: boolean | null;
  /** The type of report that suits the text named "request", by the API's name. Null or absent: not judged. */
  report_type?: string | null;
}

/** Has the AI model correct the spelling of typed texts, and say whether the request is one for a data report. */
export function correctTexts(texts: Record<string, string>, signal?: AbortSignal): Promise<CorrectedTexts> {
  return serve("intake", "correctTexts", () => apiFetch("/requests/correct", { limitMs: LONG_CALL_MS, method: "POST", body: { texts }, signal }));
}

/** Changes the widgets and the scope of the guided report as the person asks in words. Nothing is stored. */
export function changeWidgets(input: FormPlan & { text: string; request: string }, signal?: AbortSignal): Promise<FormChange> {
  return serve("intake", "changeWidgets", () => apiFetch("/requests/widgets", { limitMs: LONG_CALL_MS, method: "POST", body: input, signal }));
}

/** Has the AI model suggest widgets for the guided report. Nothing is stored. */
export function suggestFormWidgets(input: SuggestInput, signal?: AbortSignal): Promise<FormSuggestions> {
  return serve("intake", "suggestFormWidgets", () => apiFetch("/requests/suggestions", { limitMs: LONG_CALL_MS, method: "POST", body: input, signal }));
}

/** The ten best matches for one economy name, each with its code. One name per call. */
export function resolveEconomyNames(name: string): Promise<EconomyMatch[]> {
  return serve("intake", "resolveEconomyNames", () =>
    apiFetch("/lookup/economies", { limitMs: LONG_CALL_MS, method: "GET", query: { q: name } })
  );
}

/** The ten best matches for one indicator name. With an economy, each says if it has values there. */
export function resolveIndicatorNames(name: string, economy?: string): Promise<IndicatorMatch[]> {
  return serve("intake", "resolveIndicatorNames", () =>
    apiFetch("/lookup/indicators", { limitMs: LONG_CALL_MS, method: "GET", query: { q: name, economy } })
  );
}

/**
 * R1: free text (a chat or the canvas's "describe your report") turned into the request's fields, or
 * the next question while one is missing. Replaces the browser's own parser (domain/report-plan.ts)
 * once it is live.
 */
export function parseRequest(input: ParseInput): Promise<ParseResult> {
  return serve("intake", "parseRequest", () => apiFetch("/requests/parse", { limitMs: LONG_CALL_MS, method: "POST", body: input }));
}
