// Pure TypeScript: no React, no strings (R-28, R-23).
//
// The pages suggested for a request, and the request read from a chat message. The
// guided flow and the chat both use them (reviewer feedback 2026-12-12). SIMULATED and PROPOSED
// (R-35): the backend's outline step will make these choices; this file stands in for it.

import type { PageTemplateId } from "./page-template";
import { indicatorsIn, suggestIndicators } from "./indicators";
import {
  EMPTY_REQUEST,
  FIRST_YEAR,
  LAST_YEAR,
  TONES,
  formatEconomies,
  formatIndicators,
  formatPeriod,
  formatToneLength,
  parsePeriod,
  parseToneLength,
  type RequestFields,
} from "./request";
import { economiesIn } from "./sample-generator";

// The templates that suit each report type, best first.
const BY_TYPE: Record<string, readonly PageTemplateId[]> = {
  "country-profile": ["header-charts", "key-figures", "data-table", "text-chart", "text"],
  "comparative-analysis": ["header-charts", "data-table", "text-chart", "key-figures", "chart"],
  "thematic-brief": ["text", "text-chart", "text-diagram", "key-figures", "chart"],
  "from-scratch": ["header-charts", "text", "data-table", "text-chart"],
};

// The page each persona needs most: it comes second, after the opening page.
const BY_PERSONA: Record<string, PageTemplateId> = {
  economist: "key-figures",
  "data-analyst": "data-table",
  "policy-specialist": "text",
  researcher: "text-chart",
};

const PAGES_BY_LENGTH: Record<string, number> = { Short: 2, Medium: 3, Long: 4 };

/** The pages suggested for a request, in page order: from its type, its persona and its length. */
export function suggestTemplates(
  fields: Pick<RequestFields, "reportTypeId" | "personaId" | "toneLength">
): PageTemplateId[] {
  const [first, ...rest] = BY_TYPE[fields.reportTypeId] ?? BY_TYPE["country-profile"];
  const favourite = BY_PERSONA[fields.personaId];
  const ranked = new Set([first, ...(favourite ? [favourite] : []), ...rest]);
  return [...ranked].slice(0, PAGES_BY_LENGTH[parseToneLength(fields.toneLength).length] ?? 3);
}

/** What a report needs before it can be planned (owner request 2026-12-12), in the order asked. */
export const REQUEST_TOPICS = ["economies", "indicators", "period"] as const;
export type RequestTopic = (typeof REQUEST_TOPICS)[number];

/** What the chat answers once nothing is missing. `assumed` lists the topics the person left to the
 *  assistant, `fromReport` the ones taken from the report the chat sits beside. */
export interface DataRequest {
  fields: RequestFields;
  assumed: RequestTopic[];
  fromReport: RequestTopic[];
  /** Some of the years asked for have no data, so the period was cut to those that do. */
  limited: boolean;
}

/** The next question of the chat, with answers to choose from. */
export interface RequestQuestion {
  topic: RequestTopic;
  suggestions: string[];
  /** The last message added nothing the chat could read, so the question is asked again. */
  unclear: boolean;
}

/** What the messages say so far: a data request when nothing is missing, otherwise the next question. */
export interface ChatRequest {
  fields: RequestFields;
  data: DataRequest | null;
  question: RequestQuestion | null;
  /** The answers have moved on from the first message, so it no longer describes the report. */
  restated: boolean;
}

// PROPOSED (R-35): the economies offered for a region, and when no place is named at all.
const REGIONS: readonly { pattern: RegExp; economies: readonly string[] }[] = [
  { pattern: /\beast(ern)? africa/i, economies: ["Kenya", "Uganda", "Tanzania", "Rwanda", "Ethiopia"] },
  { pattern: /\bwest(ern)? africa/i, economies: ["Nigeria", "Ghana", "Senegal", "Côte d’Ivoire", "Mali"] },
  { pattern: /\bsouthern africa/i, economies: ["South Africa", "Botswana", "Namibia", "Zambia", "Zimbabwe"] },
  { pattern: /\bnorth(ern)? africa|\bmiddle east/i, economies: ["Egypt", "Morocco", "Tunisia", "Jordan", "Saudi Arabia"] },
  { pattern: /\bafrica/i, economies: ["Nigeria", "South Africa", "Kenya", "Ethiopia", "Ghana", "Senegal"] },
  { pattern: /\bsouth ?east(ern)? asia/i, economies: ["Indonesia", "Vietnam", "Thailand", "Philippines", "Malaysia"] },
  { pattern: /\bsouth asia/i, economies: ["India", "Bangladesh", "Pakistan", "Sri Lanka", "Nepal"] },
  { pattern: /\bcentral asia/i, economies: ["Kazakhstan", "Uzbekistan", "Kyrgyzstan", "Tajikistan"] },
  { pattern: /\basia/i, economies: ["India", "Indonesia", "China", "Japan", "Vietnam", "Bangladesh"] },
  { pattern: /\blatin america|\bsouth america/i, economies: ["Brazil", "Mexico", "Colombia", "Argentina", "Peru"] },
  { pattern: /\beurope/i, economies: ["Germany", "France", "Italy", "Spain", "Poland"] },
];
const COMMON_ECONOMIES = ["Kenya", "Nigeria", "India", "Indonesia", "Brazil", "South Africa"];
const SUGGESTED_ECONOMIES = 6;

const ADDS = /\b(add|also|include|including|plus|as well)\b|\bcompar\w* (it |this |them )?(with|to|against)\b/i;
const REPLACES = /\b(only|instead)\b/i;
const REMOVES = /\b(remove|without|exclude|drop|leave out)\b/i;
const DELEGATES =
  /\b(choose|pick|decide|select|suggest)( \w+)? for me\b|\byou (choose|decide|pick)\b|\b(not sure|no preference|up to you|any of (them|these))\b|\b(don['’]?t|do not) (know|mind)\b/i;

const COUNTS: Record<string, number> = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

/** The period a text names, within the years that have data; "" when it names none. */
function periodIn(text: string): string {
  const recent = /\b(?:last|past|previous) (?:(\d{1,2}|two|three|four|five|six|seven|eight|nine|ten) years|(decade))\b/i.exec(text);
  if (recent) {
    const count = recent[2] ? 10 : (COUNTS[recent[1].toLowerCase()] ?? Number(recent[1]));
    if (count > 0) return formatPeriod(Math.max(FIRST_YEAR, LAST_YEAR - count + 1), LAST_YEAR);
  }
  // "2019-23" names two years.
  const full = text.replace(/\b((?:19|20))(\d\d)\s?[-–/]\s?(\d\d)\b/g, "$1$2 to $1$3");
  const { from, to } = parsePeriod(full);
  if (from === null || to === null) return "";
  const open = /\b(since|from|after)\s+(19|20)\d\d\b/i.test(full) && from === to;
  const first = Math.min(from, to);
  const last = open ? LAST_YEAR : Math.max(from, to);
  if (first > LAST_YEAR || last < FIRST_YEAR) return "";
  return formatPeriod(Math.max(FIRST_YEAR, first), Math.min(LAST_YEAR, last));
}

const PERIODS = [5, 10, 25].map((years) => formatPeriod(LAST_YEAR - years + 1, LAST_YEAR));

/** A follow-up replaces what it names, unless it says to add to it or take from it. */
function merged(text: string, before: readonly string[], named: readonly string[]): string[] {
  if (named.length === 0) return [...before];
  if (before.length === 0 || REPLACES.test(text)) return [...named];
  if (REMOVES.test(text)) return before.filter((name) => !named.includes(name));
  return ADDS.test(text) ? [...new Set([...before, ...named])] : [...named];
}

/** The latest message that answers wins, so a follow-up changes only what it mentions. */
function latestOf(messages: readonly string[], read: (text: string) => string): string {
  for (const text of [...messages].reverse()) {
    const value = read(text);
    if (value) return value;
  }
  return "";
}

const lengthIn = (text: string) =>
  /\b(short|concise)\b|(?<!thematic )\bbrief\b/i.test(text) ? "Short" : /\b(long|detailed|in[- ]depth)\b/i.test(text) ? "Long" : "";
const toneIn = (text: string) => TONES.find((tone) => new RegExp(`\\b${tone}\\b`, "i").test(text)) ?? "";
const audienceIn = (text: string) => {
  const found =
    /\bfor (?:an audience of |the )?((?:senior |junior )?(?:policy ?makers|economists|analysts|students|journalists|researchers|investors|executives|managers|donors|general public|ministers|officials))\b/i.exec(text)?.[1];
  return found ? found[0].toUpperCase() + found.slice(1).toLowerCase() : "";
};

type Answers = Record<RequestTopic, string[]>;

function suggestionsFor(topic: RequestTopic, said: string, document: string): string[] {
  // What the chat's document covers comes first: the person chose it for this report.
  if (topic === "economies") {
    const region = REGIONS.find(({ pattern }) => pattern.test(said))?.economies;
    return [...new Set([...(region ?? economiesIn(document)), ...(region ?? COMMON_ECONOMIES)])].slice(0, SUGGESTED_ECONOMIES);
  }
  if (topic === "indicators") {
    return suggestIndicators(said, document);
  }
  const covered = periodIn(document);
  return [...new Set([...(covered.includes(" to ") ? [covered] : []), ...PERIODS])];
}

/** A message that asks for the report itself, not for data: "show my report", "edit the report in the
 *  workspace". "A report on health" is a request, so only "my", "the" or "this" report counts. */
export function reportCommandIn(text: string): "view" | "edit" | null {
  const named = /\b(my|the|this|that|our)( \w+)? report\b(?! (on|about|for|of|covering)\b)/i.test(text);
  if (named && /\b(edit|change|work on|workspace)\b/i.test(text)) return "edit";
  if (/\b(go to|open|take me to) (my |the )?workspace\b/i.test(text)) return "edit";
  if (named && /\b(show|view|see|open|display|go to|take me|guide me|bring|where)\b/i.test(text)) return "view";
  return null;
}

/** Reads a request for data from the person's chat messages, oldest first. The first message is the
 *  request; later ones answer the questions or refine it. `document` is the text of the document
 *  chosen for the chat, used only for suggestions. `report`: the request of the report the chat sits
 *  beside in the workspace, whose economies and years hold until the person names others. */
export function readChatRequest(
  messages: readonly string[],
  document: string,
  usesUpload: boolean,
  report: Pick<RequestFields, "economies" | "period"> | null = null
): ChatRequest {
  const fromReport = new Set<RequestTopic>();
  let answers: Answers = { economies: [], indicators: [], period: [] };
  if (report) {
    const economies = economiesIn(report.economies);
    const period = periodIn(report.period);
    if (economies.length) fromReport.add("economies");
    if (period) fromReport.add("period");
    answers = { economies, indicators: [], period: period ? [period] : [] };
  }
  let first = "";
  let asked: RequestTopic | null = null;
  let unclear = false;
  const assumed = new Set<RequestTopic>();
  messages.forEach((text, index) => {
    const before = JSON.stringify(answers);
    const period = periodIn(text);
    const named: Answers = { economies: economiesIn(text), indicators: indicatorsIn(text), period: period ? [period] : [] };
    answers = {
      economies: merged(text, answers.economies, named.economies),
      indicators: merged(text, answers.indicators, named.indicators),
      period: named.period.length ? named.period : answers.period,
    };
    for (const topic of REQUEST_TOPICS) {
      if (!named[topic].length) continue;
      assumed.delete(topic);
      fromReport.delete(topic);
    }
    if (asked && answers[asked].length === 0 && DELEGATES.test(text)) {
      const offered = suggestionsFor(asked, messages.slice(0, index + 1).join(" "), document);
      answers = { ...answers, [asked]: offered.slice(0, asked === "indicators" ? 3 : 1) };
      assumed.add(asked);
    }
    const next = REQUEST_TOPICS.find((topic) => answers[topic].length === 0) ?? null;
    unclear = asked !== null && next === asked && JSON.stringify(answers) === before;
    asked = next;
    if (index === 0) first = JSON.stringify(answers);
  });

  const compares = answers.economies.length > 1 || messages.some((text) => /\b(compar\w*|versus|vs)\b/i.test(text));
  const asking = messages.findLast((text) => periodIn(text) !== "") ?? "";
  const limited = (asking.match(/\b(19|20)\d\d\b/g) ?? []).some((year) => +year < FIRST_YEAR || +year > LAST_YEAR);
  const thematic = messages.some((text) => /\bthematic\b/i.test(text));
  const fields: RequestFields = {
    ...EMPTY_REQUEST,
    request: messages[0] ?? "",
    reportTypeId: thematic ? "thematic-brief" : compares ? "comparative-analysis" : "country-profile",
    audience: latestOf(messages, audienceIn),
    toneLength: formatToneLength(latestOf(messages, toneIn), latestOf(messages, lengthIn) || "Medium"),
    economies: formatEconomies(answers.economies),
    indicators: formatIndicators(answers.indicators),
    period: answers.period[0] ?? "",
    sources: [...EMPTY_REQUEST.sources, ...(usesUpload ? ["uploads"] : [])],
  };
  const topic = REQUEST_TOPICS.find((t) => answers[t].length === 0);
  return {
    fields,
    data: topic ? null : { fields, assumed: [...assumed], fromReport: [...fromReport], limited },
    question: topic ? { topic, suggestions: suggestionsFor(topic, messages.join(" "), document), unclear } : null,
    restated: JSON.stringify(answers) !== first,
  };
}
