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

/** A data source the report may draw on. `access` says whether its content can leave the
 *  organisation: an internal source keeps the report on the internal route. */
export interface SourceOption extends RequestOption {
  access: "public" | "internal";
}

/** FIXTURE for /config sources (R-26): the server will list the enabled sources. */
export const SOURCES: readonly SourceOption[] = [
  { id: "data360", label: "Data360", access: "public" },
  { id: "wdi", label: "World Development Indicators", access: "public" },
  { id: "uploads", label: "Your uploaded documents", access: "internal" },
];

export const DEFAULT_SOURCES: readonly string[] = ["data360", "wdi"];

/** The chosen sources that cannot go on the external route (J1 step 2). Empty when the report is
 *  not meant for external publishing, or every chosen source is public. */
export function sourcesBlockingExternal(fields: Pick<RequestFields, "sources" | "externalPublishing">): SourceOption[] {
  if (!fields.externalPublishing) return [];
  return SOURCES.filter((s) => s.access === "internal" && (fields.sources ?? []).includes(s.id));
}

export interface RequestFields {
  request: string;
  reportTypeId: string;
  personaId: string;
  audience: string;
  toneLength: string;
  economies: string;
  indicators: string;
  period: string;
  /** Ids of the enabled sources (J1 step 2). Absent in requests saved before it existed. */
  sources: string[];
  /** "Intended for external publishing" (J1 step 2). Marks intent only: the route is computed by
   *  the server from the sources. */
  externalPublishing: boolean;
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
  sources: [...DEFAULT_SOURCES],
  externalPublishing: false,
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
  sources: [...DEFAULT_SOURCES],
  externalPublishing: false,
};

// The dropdowns of the request form (owner request 2026-12-09). The form still stores plain text, in
// the shapes the rest of the app reads: "Analytical, medium", "Kenya, Uganda" and "2019 to 2023".
// FIXTURE (R-26): tones and lengths belong in /config; the year range is PROPOSED (R-35).

export const TONES: readonly string[] = [
  "Analytical",
  "Plain language",
  "Formal",
  "Briefing",
];
export const LENGTHS: readonly string[] = ["Short", "Medium", "Long"];

/** "Analytical, medium" split into its tone and length; either is "" when it is not on the lists. */
export function parseToneLength(value: string): {
  tone: string;
  length: string;
} {
  // Either may be given alone, so each is looked for in every part.
  const parts = value.split(",").map((part) => part.trim().toLowerCase());
  return {
    tone: TONES.find((t) => parts.includes(t.toLowerCase())) ?? "",
    length: LENGTHS.find((l) => parts.includes(l.toLowerCase())) ?? "",
  };
}

export function formatToneLength(tone: string, length: string): string {
  if (!tone) return length;
  return length ? `${tone}, ${length.toLowerCase()}` : tone;
}

export const FIRST_YEAR = 1990;
export const LAST_YEAR = 2025;
/** Newest first, as people usually pick recent years. */
export const PERIOD_YEARS: readonly number[] = Array.from(
  { length: LAST_YEAR - FIRST_YEAR + 1 },
  (_, i) => LAST_YEAR - i,
);

/** "2019 to 2023" (or "2019-2023", or one year) as from and to; null where a year is missing. */
export function parsePeriod(value: string): {
  from: number | null;
  to: number | null;
} {
  const years = (value.match(/\b(19\d\d|20\d\d)\b/g) ?? []).map(Number);
  return { from: years[0] ?? null, to: years[1] ?? years[0] ?? null };
}

export function formatPeriod(from: number | null, to: number | null): string {
  if (from === null && to === null) return "";
  if (from === null || to === null || from === to) return String(from ?? to);
  return `${Math.min(from, to)} to ${Math.max(from, to)}`;
}

/** "Kenya, Uganda" as a list of names. */
export function parseEconomies(value: string): string[] {
  return value
    .split(/,|;/)
    .map((part) => part.trim())
    .filter(Boolean);
}

/** "GDP growth, Inflation" as a list of names. */
export function parseIndicators(value: string): string[] {
  return parseEconomies(value);
}

export function formatIndicators(names: readonly string[]): string {
  return names.join(", ");
}

export function formatEconomies(names: readonly string[]): string {
  return names.join(", ");
}

export function fieldLabelFor(
  options: readonly RequestOption[],
  id: string,
): string {
  return options.find((o) => o.id === id)?.label ?? "";
}
