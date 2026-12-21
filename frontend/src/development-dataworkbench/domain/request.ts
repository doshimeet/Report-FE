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
  // "Start from scratch" is no longer offered (owner request 2026-12-20). A report saved with it still
  // opens: the API keeps the type, and its plan below stays.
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
  // Data360 is the one source of data (owner decision 2026-12-14). The API's other chips add nothing:
  // World Development Indicators is a database within Data360, and uploads are not used in reports.
  { id: "data360", label: "Data360", access: "public" },
];

export const DEFAULT_SOURCES: readonly string[] = ["data360"];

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
  /** The author's role in their own words, when the persona is "custom". */
  role?: string;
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

export const MONTHS: readonly string[] = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTH = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?";
const YEAR = "(19\\d\\d|20\\d\\d)";
const IN_MONTHS = new RegExp(`\\b${MONTH}(?:\\s+${YEAR})?\\s*(?:to|-|–|—|and|until|through|thru)\\s*${MONTH}\\s+${YEAR}\\b|\\b${MONTH}\\s+${YEAR}\\b`, "i");
const monthNumber = (name: string) => MONTHS.findIndex((month) => month.slice(0, 3).toLowerCase() === name.slice(0, 3).toLowerCase()) + 1;

/** A period of months, from 1 to 12, both ends included. */
export interface MonthPeriod {
  from: number;
  to: number;
  fromMonth: number;
  toMonth: number;
}

/** The first months a text names: "March 2022 to June 2023", "March to June 2022" or "March 2022". Null for years alone. */
export function monthsIn(text: string): MonthPeriod | null {
  const match = IN_MONTHS.exec(text);
  if (!match) return null;
  if (match[5]) {
    const month = monthNumber(match[5]);
    return { from: Number(match[6]), to: Number(match[6]), fromMonth: month, toMonth: month };
  }
  const ends = [
    { year: Number(match[2] ?? match[4]), month: monthNumber(match[1]) },
    { year: Number(match[4]), month: monthNumber(match[3]) },
  ].sort((a, b) => a.year - b.year || a.month - b.month);
  return { from: ends[0].year, to: ends[1].year, fromMonth: ends[0].month, toMonth: ends[1].month };
}

/** "March 2022 to June 2023", or one month. */
export function formatMonths({ from, to, fromMonth, toMonth }: MonthPeriod): string {
  const first = `${MONTHS[fromMonth - 1]} ${from}`;
  const last = `${MONTHS[toMonth - 1]} ${to}`;
  return first === last ? first : `${first} to ${last}`;
}

/** "2019 to 2023" (or "2019-2023", or one year) as from and to; null where a year is missing. */
export function parsePeriod(value: string): {
  from: number | null;
  to: number | null;
} {
  const months = monthsIn(value);
  if (months) return { from: months.from, to: months.to };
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

/** "GDP growth; Inflation" as a list of names. A comma is often part of a name, as in "Inflation, consumer
 *  prices (annual %)", so it parts two names only where the next one starts with a capital. */
export function parseIndicators(value: string): string[] {
  return value
    .split(value.includes(";") ? ";" : /,\s*(?=[A-Z])/)
    .map((part) => part.trim())
    .filter(Boolean);
}

export function formatIndicators(names: readonly string[]): string {
  return names.join("; ");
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
