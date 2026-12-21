// The details a request gives in its own words (owner request 2026-12-20): what the person writes under
// "What topics should the report address?" fills the guided report's other fields, where they are not
// set by the person already. Pure TypeScript (R-28); the matching is plain words, no AI.

import { economyName } from "./tile-map";
import { LENGTHS, PERSONAS, TONES } from "./request";

// World Bank regions by ISO2 code, so "South Asia" chooses its economies. Only codes the economy list
// knows are used.
const REGIONS: { names: readonly string[]; iso2: readonly string[] }[] = [
  { names: ["south asia"], iso2: ["AF", "BD", "BT", "IN", "LK", "MV", "NP", "PK"] },
  {
    names: ["sub-saharan africa", "sub saharan africa"],
    iso2: [
      "AO", "BF", "BI", "BJ", "BW", "CD", "CF", "CG", "CI", "CM", "CV", "ER", "ET", "GA", "GH", "GM", "GN", "GQ",
      "GW", "KE", "KM", "LR", "LS", "MG", "ML", "MR", "MU", "MW", "MZ", "NA", "NE", "NG", "RW", "SC", "SD", "SL",
      "SN", "SO", "SS", "ST", "SZ", "TD", "TG", "TZ", "UG", "ZA", "ZM", "ZW",
    ],
  },
  { names: ["east africa", "eastern africa"], iso2: ["BI", "DJ", "ER", "ET", "KE", "RW", "SO", "SS", "TZ", "UG"] },
  { names: ["west africa", "western africa"], iso2: ["BF", "BJ", "CI", "CV", "GH", "GM", "GN", "GW", "LR", "ML", "MR", "NE", "NG", "SL", "SN", "TG"] },
  {
    names: ["latin america and the caribbean", "latin america & the caribbean", "latin america"],
    iso2: [
      "AR", "BB", "BO", "BR", "BS", "BZ", "CL", "CO", "CR", "CU", "DM", "DO", "EC", "GD", "GT", "GY", "HN", "HT",
      "JM", "KN", "LC", "MX", "NI", "PA", "PE", "PY", "SR", "SV", "TT", "UY", "VC", "VE",
    ],
  },
  {
    names: ["middle east and north africa", "middle east & north africa", "mena"],
    iso2: ["AE", "BH", "DJ", "DZ", "EG", "IL", "IQ", "IR", "JO", "KW", "LB", "LY", "MA", "MT", "OM", "PS", "QA", "SA", "SY", "TN", "YE"],
  },
  {
    names: ["east asia and pacific", "east asia & pacific", "east asia"],
    iso2: ["AU", "CN", "FJ", "ID", "JP", "KH", "KR", "LA", "MM", "MN", "MY", "NZ", "PG", "PH", "SB", "SG", "TH", "TL", "VN"],
  },
  { names: ["north america"], iso2: ["CA", "US"] },
];

const plain = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const words = (text: string, pattern: string) => new RegExp(`(^|[^\\p{L}])(${pattern})(?=$|[^\\p{L}])`, "iu").test(plain(text));

/** The regions a request names, with the economies of each that `names` holds. */
export function regionsIn(text: string, names: readonly string[]): { region: string; economies: string[] }[] {
  const found: { region: string; economies: string[] }[] = [];
  let rest = plain(text);
  for (const region of REGIONS) {
    const way = region.names.find((name) => words(rest, name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    if (!way) continue;
    rest = rest.replace(way, " ");
    const economies = region.iso2.map((code) => economyName(code, "")).filter((name) => name !== "" && names.includes(name));
    if (economies.length > 0) found.push({ region: region.names[0].replace(/\b\w/g, (c) => c.toUpperCase()).replace(/\bAnd\b/g, "and").replace(/\bThe\b/g, "the"), economies });
  }
  return found;
}

/** The report type the request asks for: a comparison, one economy's profile, or a brief on a theme. */
export function reportTypeIn(text: string, economyCount: number, regionCount: number): string | null {
  if (!text.trim()) return null;
  if (words(text, "compar\\w*|versus|vs\\.?|against|relative to|differ\\w*|between|benchmark\\w*|rank\\w*")) return "comparative-analysis";
  if (words(text, "profile|overview|snapshot|fact ?sheet")) return economyCount + regionCount > 0 ? "country-profile" : "thematic-brief";
  if (words(text, "brief|theme|thematic|policy note")) return "thematic-brief";
  if (economyCount === 1 && regionCount === 0) return "country-profile";
  if (economyCount > 1 || regionCount > 1) return "comparative-analysis";
  return economyCount + regionCount > 0 ? "thematic-brief" : null;
}

const PERSONA_WORDS: Record<string, string> = {
  researcher: "researcher|academic|research paper",
  economist: "economist|macroeconomic analysis",
  "policy-specialist": "policy specialist|policy adviser|policy advisor|policy officer",
  "data-analyst": "data analyst|analyst",
};

/** The role the person writes in, when the request says it: "as an economist". */
export function personaIn(text: string): string | null {
  for (const persona of PERSONAS) {
    const pattern = PERSONA_WORDS[persona.id];
    if (pattern && words(text, `(?:as an?|i am an?|i'm an?)\\s+(?:${pattern})`)) return persona.id;
  }
  return null;
}

const AUDIENCES: { pattern: string; label: string }[] = [
  { pattern: "policy ?makers?|policymakers", label: "Policymakers" },
  { pattern: "ministers?|ministry|government officials?", label: "Government officials" },
  { pattern: "board|executives?|senior management|leadership", label: "Senior management" },
  { pattern: "donors?|development partners?", label: "Development partners" },
  { pattern: "general public|the public|citizens", label: "The general public" },
  { pattern: "journalists?|media|press", label: "Journalists" },
  { pattern: "researchers|academics|students", label: "Researchers" },
  { pattern: "investors?", label: "Investors" },
];

/** The audience, when the request names one: "for policymakers". */
export function audienceIn(text: string): string | null {
  for (const audience of AUDIENCES) {
    if (words(text, `(?:for|to|aimed at|audience(?: is| of)?:?)\\s+(?:the\\s+)?(?:${audience.pattern})`)) return audience.label;
  }
  return null;
}

/** The tone and the length, each "" when the request does not say. */
export function toneLengthIn(text: string): { tone: string; length: string } {
  const tone = words(text, "plain language|plain english|simple language|non-technical|easy to read")
    ? "Plain language"
    : words(text, "formal")
      ? "Formal"
      : words(text, "briefing|briefing note|talking points")
        ? "Briefing"
        : words(text, "analytical|in-depth analysis|technical")
          ? "Analytical"
          : "";
  const length = words(text, "short|brief|concise|one page|one-page|quick")
    ? "Short"
    : words(text, "long|detailed|in-depth|comprehensive|thorough")
      ? "Long"
      : words(text, "medium")
        ? "Medium"
        : "";
  return { tone: TONES.includes(tone) ? tone : "", length: LENGTHS.includes(length) ? length : "" };
}

const NUMBER_WORDS: Record<string, number> = {
  two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20, thirty: 30,
};

/** "Over the last ten years", "in the past 5 years", "the last decade": the years to `last`. */
export function recentPeriodIn(text: string, last: number): { from: number; to: number } | null {
  const lower = plain(text);
  if (/\b(last|past)\s+decade\b/.test(lower)) return { from: last - 9, to: last };
  const match = /\b(?:last|past|previous|recent)\s+(\d{1,2}|[a-z]+)\s+years?\b/.exec(lower);
  if (!match) return null;
  const n = /^\d+$/.test(match[1]) ? Number(match[1]) : NUMBER_WORDS[match[1]];
  return n && n > 0 ? { from: last - n + 1, to: last } : null;
}
