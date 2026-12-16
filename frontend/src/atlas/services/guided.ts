import { apiFetch } from "./http";
import { resolveEconomyNames } from "./intake";
import { seg } from "./serve";
import type { NewReportInput } from "./types";
import type { OutputLayout } from "./report-document";

export interface GuidedEconomy {
  code: string;
  name: string;
}

export interface GuidedIndicator {
  database: string;
  dataset: string;
  id: string;
  name: string;
  definition: string | null;
  unit: string | null;
}

export interface GuidedDiscovery {
  economies: GuidedEconomy[];
  indicators: GuidedIndicator[];
  recommended: GuidedIndicator[];
  unmatched_topics: string[];
  query: string;
  years: number[];
  report_type: string;
  output_layout: OutputLayout;
  search_issue: boolean;
  audience: string | null;
  tone: string | null;
  length: string | null;
}

export interface GuidedScope {
  economies: string[];
  indicators: Pick<GuidedIndicator, "database" | "id">[];
  period: { from: number; to: number };
}

export interface GuidedCoverage extends Pick<GuidedIndicator, "database" | "id" | "name" | "unit"> {
  years: Record<string, number[]>;
  ambiguous: boolean;
}

export interface GuidedReview {
  pages: { title: string; widgets: ("narrative" | "kpi" | "chart" | "table")[] }[];
  series: (Pick<GuidedIndicator, "database" | "id"> & { coverage: GuidedCoverage | null; error: string | null })[];
}

export function discoverGuided(question: string, economyHints: string[]) {
  return apiFetch<GuidedDiscovery>("/guided/discover", {
    method: "POST",
    body: { question, economy_hints: economyHints },
  });
}

export async function findGuidedEconomies(query: string, signal?: AbortSignal): Promise<GuidedEconomy[]> {
  const matches = await resolveEconomyNames(query, "data360", signal);
  return matches.filter((match) => !match.is_group);
}

export function findGuidedIndicators(query: string, economies: string[], signal?: AbortSignal) {
  return apiFetch<GuidedIndicator[]>("/guided/indicators", { query: { q: query, economies: economies.join(";") }, signal });
}

export function getGuidedIndicatorMetadata({ database, id }: GuidedIndicator, signal?: AbortSignal) {
  return apiFetch<Pick<GuidedIndicator, "unit" | "definition">>(`/guided/indicators/${seg(database)}/${seg(id)}`, { signal });
}

export function checkGuidedCoverage(scope: GuidedScope) {
  return apiFetch<GuidedCoverage[]>("/guided/coverage", { method: "POST", body: scope });
}

export function reviewGuidedReport(question: string, reportType: string, scope: GuidedScope | null) {
  return apiFetch<GuidedReview>("/guided/review", { method: "POST", body: { question, report_type: reportType, scope } });
}

export function storeGuidedReport(body: NewReportInput, idempotencyKey: string) {
  return apiFetch<{ report_id: string; job_id: string }>("/guided/reports", { method: "POST", body, idempotencyKey });
}
