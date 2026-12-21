// The economies a request names in its own words, so the Scope step starts with them chosen
// (owner request 2026-12-14). Names are matched whole, longest first, so "Niger" is not found in
// "Nigeria" nor "Sudan" in "South Sudan". A few common other names and abbreviations are known too.

import { monthsIn, type MonthPeriod } from "./request";
import { economyName } from "./tile-map";

// Other names, by ISO2 code. Matched without regard to case.
const OTHER_NAMES: Record<string, readonly string[]> = {
  US: ["united states of america"],
  GB: ["britain", "great britain"],
  CI: ["ivory coast", "cote d'ivoire"],
  CD: ["democratic republic of the congo", "dr congo"],
  CG: ["republic of the congo"],
  MM: ["burma", "myanmar"],
  KR: ["korea, rep.", "republic of korea"],
  KP: ["korea, dem. rep.", "north korea"],
  RU: ["russian federation"],
  TR: ["turkey", "turkiye"],
  CZ: ["czech republic"],
  SY: ["syrian arab republic"],
  IR: ["iran, islamic rep."],
  EG: ["egypt, arab rep."],
  LA: ["lao pdr", "laos"],
  VN: ["viet nam"],
  HK: ["hong kong"],
  PS: ["west bank and gaza", "palestine"],
};
// Abbreviations, matched only as written, so "us" in a sentence is not the United States.
const ABBREVIATIONS: Record<string, readonly string[]> = {
  US: ["US", "USA", "U.S.", "U.S.A."],
  GB: ["UK", "U.K."],
  AE: ["UAE"],
  CD: ["DRC"],
};

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[’‘`]/g, "'")
    .toLowerCase();

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The names of `names` (the request form's economy names) that `text` mentions, in the order they appear. */
export function economiesIn(text: string, names: readonly string[]): string[] {
  if (!text.trim()) return [];
  // Every way of writing each economy, with the name it stands for.
  const ways: { text: string; name: string; exact: boolean }[] = names.map((name) => ({ text: plain(name), name, exact: false }));
  const nameOf = (iso2: string) => {
    const name = economyName(iso2, "");
    return name && names.includes(name) ? name : null;
  };
  for (const [iso2, others] of Object.entries(OTHER_NAMES)) {
    const name = nameOf(iso2);
    if (name) for (const other of others) ways.push({ text: plain(other), name, exact: false });
  }
  for (const [iso2, short] of Object.entries(ABBREVIATIONS)) {
    const name = nameOf(iso2);
    if (name) for (const s of short) ways.push({ text: s, name, exact: true });
  }
  ways.sort((a, b) => b.text.length - a.text.length);

  // Each match is blanked out, so a shorter name inside a longer one is not found again.
  let lower = plain(text);
  let asWritten = text.normalize("NFD").replace(/[̀-ͯ]/g, "");
  const found: { at: number; name: string }[] = [];
  for (const way of ways) {
    const pattern = new RegExp(`(^|[^\\p{L}\\p{N}])(${escape(way.text)})(?=$|[^\\p{L}\\p{N}])`, way.exact ? "u" : "iu");
    const source = way.exact ? asWritten : lower;
    const match = pattern.exec(source);
    if (!match) continue;
    const at = match.index + match[1].length;
    const blank = (s: string) => s.slice(0, at) + " ".repeat(match[2].length) + s.slice(at + match[2].length);
    lower = blank(lower);
    asWritten = blank(asWritten);
    if (!found.some((f) => f.name === way.name)) found.push({ at, name: way.name });
  }
  return found.sort((a, b) => a.at - b.at).map((f) => f.name);
}

/** The indicators of `names` that a request names, in the order they appear: "GDP growth" before "GDP". */
export function indicatorsIn(text: string, names: readonly string[]): string[] {
  // The same whole-name matching; no indicator name is also the name of an economy.
  return economiesIn(text, names);
}

/**
 * The period a request names, as the Scope step's years: "2015 to 2023" and "2015-2023" give both ends,
 * "since 2015" runs to the latest year offered, and one year alone is that year. Months are kept: "March 2022
 * to June 2023". Null when none is named.
 */
export function periodIn(text: string, years: readonly number[]): { from: number; to: number } | MonthPeriod | null {
  const offered = new Set(years);
  const months = monthsIn(text);
  if (months && offered.has(months.from) && offered.has(months.to)) {
    const alone = months.from === months.to && months.fromMonth === months.toMonth;
    return alone && new RegExp(`\\b(since|from|after)\\s+[a-z.]+\\s+${months.from}\\b`, "i").test(text)
      ? { ...months, to: Math.max(...years), toMonth: 12 }
      : months;
  }
  const named = (text.match(/\b(19\d\d|20\d\d)\b/g) ?? []).map(Number).filter((year) => offered.has(year));
  if (named.length === 0) return null;
  if (named.length > 1) return { from: Math.min(...named), to: Math.max(...named) };
  const [year] = named;
  const open = new RegExp(`\\b(since|from|after)\\s+${year}\\b`, "i").test(text);
  return { from: year, to: open ? Math.max(...years) : year };
}
