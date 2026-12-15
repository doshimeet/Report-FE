// Pure TypeScript: no React in the domain layer (R-28).
//
// The "Get started" journey (owner request 2026-12-10): four steps from the landing page to a
// report. 1. Your name and role. 2. Your country. 3. Your lens (regions, country groups, economies,
// outcome areas, institution, or a description). 4. How much time you have (the view).
// FIXTURE (R-26): roles, regions, groups, outcome areas and institutions belong in /config. The
// lists are the owner's, with the spelling of names corrected (see the final report of the change).

import { DEFAULT_SOURCES, PERSONAS, type RequestFields } from "./request";

export interface JourneyOption {
  id: string;
  label: string;
  description?: string;
}

/** Who the person is. Each maps to the nearest persona preset of the report request. */
export const ROLES = [
  {
    id: "ida-deputy",
    label: "IDA Deputy or donor representative",
    description: "I represent a government that contributes to the International Development Association (IDA).",
    persona: "policy-specialist",
  },
  {
    id: "client-government",
    label: "Client government",
    description:
      "I work for a government that borrows from or partners with the World Bank Group.",
    persona: "policy-specialist",
  },
  {
    id: "wbg-board",
    label: "WBG Board",
    description:
      "I sit on, or advise, the World Bank Group's Board of Executive Directors.",
    persona: "policy-specialist",
  },
  {
    id: "co-financier",
    label: "Co-financier",
    description: "I fund development projects alongside the World Bank Group.",
    persona: "economist",
  },
  {
    id: "civil-society",
    label: "Civil society, researcher or press",
    description: "I study, report on or advocate for development results.",
    persona: "researcher",
  },
  {
    id: "wbg-staff",
    label: "WBG staff",
    description: "I work at the World Bank Group.",
    persona: "economist",
  },
] as const satisfies readonly (JourneyOption & { persona: string })[];
export type RoleId = (typeof ROLES)[number]["id"];

export const REGIONS: readonly JourneyOption[] = [
  { id: "afe", label: "Eastern and Southern Africa" },
  { id: "afw", label: "Western and Central Africa" },
  { id: "eap", label: "East Asia and Pacific" },
  { id: "eca", label: "Europe and Central Asia" },
  { id: "lac", label: "Latin America and Caribbean" },
  { id: "mena", label: "Middle East, North Africa, Afghanistan and Pakistan" },
  { id: "sar", label: "South Asia" },
];

export const COUNTRY_GROUPS: readonly JourneyOption[] = [
  { id: "small-states", label: "Small states" },
  { id: "sids", label: "Small Island Developing States" },
  { id: "fcs", label: "Fragile and conflict-affected" },
  { id: "ldc", label: "Least developed countries" },
];

/** The outcome areas. The first seven start selected; the rest are offered under "Add more". */
export const OUTCOME_AREAS: readonly string[] = [
  "Green and Blue Planet and Resilient Populations",
  "Sustainable Food Systems",
  "Connected Communities",
  "Digital Connectivity",
  "Digital Services",
  "Gender Equality",
  "More Private Investment",
  "Inclusive and Equitable Water and Sanitation Services",
  "Affordable, Reliable and Sustainable Energy for All",
  "Better Lives for People in Fragility, Conflict, and Violence",
];
export const DEFAULT_OUTCOMES: readonly string[] = OUTCOME_AREAS.slice(0, 7);

export const INSTITUTIONS: readonly JourneyOption[] = [
  { id: "wbg", label: "World Bank Group" },
  { id: "wb", label: "World Bank" },
  { id: "ifc", label: "International Finance Corporation (IFC)" },
  { id: "miga", label: "Multilateral Investment Guarantee Agency (MIGA)" },
];

export const VIEWS = ["glance", "depth"] as const;
export type JourneyView = (typeof VIEWS)[number];

export interface JourneyAnswers {
  name: string;
  roleId: RoleId | null;
  country: string;
  regions: string[];
  groups: string[];
  economies: string[];
  outcomes: string[];
  institution: string;
  description: string;
  view: JourneyView | null;
}

export const EMPTY_ANSWERS: JourneyAnswers = {
  name: "",
  roleId: null,
  country: "",
  regions: [],
  groups: [],
  economies: [],
  outcomes: [...DEFAULT_OUTCOMES],
  institution: "wbg",
  description: "",
  view: null,
};

export function roleFor(id: RoleId | null) {
  return ROLES.find((role) => role.id === id) ?? null;
}

/** The economies after the represented country changes: the old one goes, the new one leads. */
export function seedEconomies(
  economies: readonly string[],
  previous: string,
  next: string,
): string[] {
  const rest = economies.filter((name) => name !== previous && name !== next);
  return next ? [next, ...rest] : rest;
}

// Words that point at a filter, for the simulated "Suggest filters" (no AI service yet, R-39).
const KEYWORDS: {
  pattern: RegExp;
  region?: string;
  group?: string;
  outcome?: string;
}[] = [
  {
    pattern: /\b(east|southern) africa\b|\bkenya|ethiopia|tanzania|uganda/i,
    region: "afe",
  },
  {
    pattern: /\b(west|central) africa\b|\bnigeria|ghana|senegal|sahel/i,
    region: "afw",
  },
  {
    pattern: /\beast asia|pacific|indonesia|philippines|vietnam/i,
    region: "eap",
  },
  {
    pattern: /\beurope|central asia|ukraine|t[uü]rkiye|kazakhstan/i,
    region: "eca",
  },
  {
    pattern: /\blatin america|caribbean|brazil|mexico|colombia/i,
    region: "lac",
  },
  {
    pattern: /\bmiddle east|north africa|afghanistan|pakistan|egypt|morocco/i,
    region: "mena",
  },
  { pattern: /\bsouth asia|india|bangladesh|nepal|sri lanka/i, region: "sar" },
  { pattern: /\bsmall states?\b/i, group: "small-states" },
  { pattern: /\bisland/i, group: "sids" },
  {
    pattern: /\bfragil|conflict|violence|fcv\b/i,
    group: "fcs",
    outcome: OUTCOME_AREAS[9],
  },
  { pattern: /\bleast developed|ldcs?\b|poorest/i, group: "ldc" },
  {
    pattern: /\bclimate|green|resilien|ocean|blue economy/i,
    outcome: OUTCOME_AREAS[0],
  },
  { pattern: /\bfood|agricultur|farm/i, outcome: OUTCOME_AREAS[1] },
  {
    pattern: /\broads?\b|transport|connected communit/i,
    outcome: OUTCOME_AREAS[2],
  },
  { pattern: /\binternet|broadband|connectivity/i, outcome: OUTCOME_AREAS[3] },
  { pattern: /\bdigital|e-government|govtech/i, outcome: OUTCOME_AREAS[4] },
  { pattern: /\bgender|women|girls/i, outcome: OUTCOME_AREAS[5] },
  {
    pattern: /\bprivate (sector|investment|capital)|investor/i,
    outcome: OUTCOME_AREAS[6],
  },
  { pattern: /\bwater|sanitation/i, outcome: OUTCOME_AREAS[7] },
  { pattern: /\benergy|electric|power\b/i, outcome: OUTCOME_AREAS[8] },
];

/** Filters suggested from a description: keyword matches only (SIMULATED until there is an AI
 *  service). Economies are names from `economyNames` found in the text. Nothing is applied here;
 *  the caller shows them for the person to keep or change (R-12). */
export function suggestFilters(
  text: string,
  economyNames: readonly string[],
): {
  regions: string[];
  groups: string[];
  outcomes: string[];
  economies: string[];
} {
  const regions = new Set<string>();
  const groups = new Set<string>();
  const outcomes = new Set<string>();
  for (const { pattern, region, group, outcome } of KEYWORDS) {
    if (!pattern.test(text)) continue;
    if (region) regions.add(region);
    if (group) groups.add(group);
    if (outcome) outcomes.add(outcome);
  }
  const lower = ` ${text.toLowerCase()} `;
  const economies = economyNames.filter(
    (name) =>
      name.length > 3 &&
      new RegExp(
        `\\b${name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
      ).test(lower),
  );
  return {
    regions: [...regions],
    groups: [...groups],
    outcomes: [...outcomes],
    economies,
  };
}

/** The report request the journey hands to the canvas. The lens goes into the request text, so the
 *  summary and the sample data read from it; the period is the default five years. */
export function requestFromJourney(answers: JourneyAnswers): RequestFields {
  const role = roleFor(answers.roleId);
  const persona = PERSONAS.some((p) => p.id === role?.persona)
    ? role!.persona
    : PERSONAS[0].id;
  const place = answers.economies.length
    ? answers.economies.join(", ")
    : answers.country;
  const focus = answers.outcomes.slice(0, 3).join(", ");
  const request =
    answers.description.trim() ||
    [
      place ? `${place}: what has changed` : "What has changed",
      focus ? `in ${focus}` : "",
    ]
      .filter(Boolean)
      .join(" ");
  return {
    request,
    reportTypeId:
      answers.economies.length > 1 ? "comparative-analysis" : "country-profile",
    personaId: persona,
    audience: role?.label ?? "",
    toneLength:
      answers.view === "glance" ? "Plain language, short" : "Analytical, long",
    economies: answers.economies.join(", ") || answers.country,
    indicators: "",
    period: "2019 to 2023",
    sources: [...DEFAULT_SOURCES],
    externalPublishing: false,
  };
}
