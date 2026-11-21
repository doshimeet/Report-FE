import { buildQuestions, resolveEconomies } from "@/atlas/domain/clarify";
import { apiFetch } from "./http";
import { seg, serve } from "./serve";
import type { ClarifyAnswer, ClarifyResponse, CreateReportInput, CreatedReport, ResolvedName } from "./types";

/** Start a report (modal, step 1). */
export function createReport(input: CreateReportInput): Promise<CreatedReport> {
  return serve("intake", "createReport", () => apiFetch("/reports", { method: "POST", body: input }));
}

/** Clarifying questions (modal, step 2). */
export function clarifyReport(reportId: string, input: CreateReportInput): Promise<ClarifyResponse> {
  return serve(
    "intake",
    "clarifyReport",
    () => apiFetch(`/reports/${seg(reportId)}/clarify`, { method: "POST", body: input }),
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

export function resolveEconomyNames(names: string[]): Promise<ResolvedName[]> {
  return serve("intake", "resolveEconomyNames", () =>
    apiFetch("/resolve/economies", { method: "GET", query: { names: names.join(",") } })
  );
}

export function resolveIndicatorNames(names: string[]): Promise<ResolvedName[]> {
  return serve("intake", "resolveIndicatorNames", () =>
    apiFetch("/resolve/indicators", { method: "GET", query: { names: names.join(",") } })
  );
}
