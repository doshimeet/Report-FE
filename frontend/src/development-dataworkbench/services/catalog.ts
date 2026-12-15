import { PERSONAS, REPORT_TYPES, type RequestOption } from "@/development-dataworkbench/domain/request";
import { apiFetch } from "./http";
import { serve } from "./serve";
import type { ApiPageTemplate, Persona } from "./types";

/** B1 */
export function getReportTypes(): Promise<RequestOption[]> {
  return serve("catalog", "getReportTypes", () => apiFetch("/config/report-types"), () => [...REPORT_TYPES]);
}

/** B2 */
export function getPersonas(): Promise<Persona[]> {
  return serve("catalog", "getPersonas", () => apiFetch("/config/personas"), () =>
    PERSONAS.map((option) => ({
      id: option.id,
      version: 1,
      name: option.label,
      audience: "",
      tone: "",
      length: "",
      outline: [],
    }))
  );
}

/** The page templates of the guided flow, with the layouts each offers. No fixture: the sample canvas
 *  lays out its own pages. */
export function getPageTemplates(): Promise<ApiPageTemplate[]> {
  return serve("catalog", "getPageTemplates", () => apiFetch("/config/page-templates"));
}
