// Pure TypeScript: no React in the domain layer (R-28).
// FIXTURE: report types and personas must come from the server's /config/* endpoints (R-26). There
// is no backend yet, so these lists are fixtures and must be replaced by the config loader.

export interface RequestOption {
  id: string;
  label: string;
}

/** FIXTURE for /config report types (R-26). The labels are the owner's reference screen. */
export const REPORT_TYPES: readonly RequestOption[] = [
  { id: "country-profile", label: "Country profile" },
  { id: "comparative-analysis", label: "Comparative analysis" },
  { id: "thematic-brief", label: "Thematic brief" },
  { id: "from-scratch", label: "Start from scratch" },
];

/** FIXTURE for /config personas (R-26). */
export const PERSONAS: readonly RequestOption[] = [
  { id: "researcher", label: "Researcher" },
  { id: "economist", label: "Economist" },
  { id: "policy-specialist", label: "Policy Specialist" },
  { id: "data-analyst", label: "Data Analyst" },
  { id: "custom", label: "Custom" },
];

export interface RequestFields {
  request: string;
  reportTypeId: string;
  personaId: string;
  audience: string;
  toneLength: string;
  economies: string;
  indicators: string;
  period: string;
}

/** SAMPLE request, taken from the owner's reference screen so the flow can be demonstrated. */
export const SAMPLE_REQUEST: RequestFields = {
  request: "Kenya since 2019: income per person and what has changed",
  reportTypeId: "country-profile",
  personaId: "economist",
  audience: "Economists and analysts",
  toneLength: "Analytical, medium",
  economies: "Kenya",
  indicators: "",
  period: "2019 to 2023",
};

/** An empty request, with the first report type and persona chosen. */
export const EMPTY_REQUEST: RequestFields = {
  request: "",
  reportTypeId: REPORT_TYPES[0].id,
  personaId: PERSONAS[0].id,
  audience: "",
  toneLength: "",
  economies: "",
  indicators: "",
  period: "",
};

export function fieldLabelFor(options: readonly RequestOption[], id: string): string {
  return options.find((o) => o.id === id)?.label ?? "";
}
