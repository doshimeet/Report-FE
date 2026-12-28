// Pure TypeScript: no React in the domain layer (R-28).
//
// SAMPLE DATA GENERATOR (R-37: every value here is invented and labelled as sample data). The
// simulated Generate run uses it to fill a data widget from the report request: the economies and
// the period it names, and a value range guessed from its wording. Nothing here is production data.
//
// Values are seeded by economy code and value range, not by widget, so every widget in a report
// agrees: the key figure for Kenya in 2023 is the last point of Kenya's line chart and Kenya's tile
// on the map.

import type { RequestFields } from "@/development-dataworkbench/domain/request";
import { NO_SHAPE } from "@/development-dataworkbench/domain/geo-codes";
import { MAP_TILES, findTile } from "@/development-dataworkbench/domain/tile-map";
import type { CategoryDatum, ScatterDatum, WidgetContent } from "@/development-dataworkbench/domain/widget";

export interface SampleEconomy {
  /** ISO3 code, for example KEN. */
  code: string;
  name: string;
}

interface ValueScale {
  id: string;
  min: number;
  max: number;
  /** Largest change from one year to the next, as a share of the range. */
  drift: number;
  decimals: number;
}

export interface SampleContext {
  economies: SampleEconomy[];
  years: number[];
  scale: ValueScale;
}

// PROPOSED (R-35) value ranges, picked by keywords in the request. They only shape sample values.
const SCALES: { pattern: RegExp; scale: ValueScale }[] = [
  {
    pattern: /growth|inflation|unemployment|rate|percent|share|%/i,
    scale: { id: "rate", min: 0.5, max: 9, drift: 0.18, decimals: 1 },
  },
  {
    pattern: /per capita|per person|income|gdp|gni/i,
    scale: { id: "income", min: 600, max: 14000, drift: 0.04, decimals: 0 },
  },
  {
    pattern: /population/i,
    scale: { id: "population", min: 1, max: 220, drift: 0.02, decimals: 1 },
  },
];
const DEFAULT_SCALE: ValueScale = { id: "index", min: 20, max: 90, drift: 0.06, decimals: 1 };

const DEFAULT_YEARS = { from: 2019, to: 2023 };
const MAX_YEARS = 30;
const DEFAULT_ECONOMY = "KEN";

// Names from the browser's region list, so any economy on the map can be named in the request.
const regionNames =
  typeof Intl !== "undefined" && "DisplayNames" in Intl
    ? new Intl.DisplayNames(["en"], { type: "region" })
    : null;

function nameOf(iso2: string, fallback: string): string {
  try {
    return regionNames?.of(iso2) ?? fallback;
  } catch {
    return fallback;
  }
}

// Short forms people type that the region list spells differently.
const ALIASES: Record<string, string> = {
  usa: "USA",
  us: "USA",
  "united states of america": "USA",
  uk: "GBR",
  uae: "ARE",
  britain: "GBR",
  "great britain": "GBR",
  russia: "RUS",
  "south korea": "KOR",
  korea: "KOR",
  "north korea": "PRK",
  "ivory coast": "CIV",
  "cote d'ivoire": "CIV",
  "côte d'ivoire": "CIV",
  drc: "COD",
  "dr congo": "COD",
  "democratic republic of the congo": "COD",
  "republic of the congo": "COG",
  congo: "COG",
  "czech republic": "CZE",
  turkey: "TUR",
  "east timor": "TLS",
  "cape verde": "CPV",
  swaziland: "SWZ",
  burma: "MMR",
  vietnam: "VNM",
  laos: "LAO",
};

let NAME_INDEX: Map<string, string> | null = null;
function nameIndex(): Map<string, string> {
  if (NAME_INDEX) return NAME_INDEX;
  NAME_INDEX = new Map(Object.entries(ALIASES));
  for (const tile of MAP_TILES) NAME_INDEX.set(nameOf(tile.iso2, tile.iso3).toLowerCase(), tile.iso3);
  return NAME_INDEX;
}

function economy(code: string): SampleEconomy {
  const tile = findTile(code);
  return { code, name: tile ? nameOf(tile.iso2, code) : code };
}

// Short forms are read only in capitals: "us" and "car" are ordinary words.
const SHORT_FORMS = /\b(USA|US|UK|DRC|UAE)\b/g;

let NAME_PATTERN: RegExp | null = null;
function namePattern(): RegExp {
  // Longest first, so "South Sudan" is not also read as "Sudan". A final n or s allows "Kenyan" and
  // "Kenya's".
  const names = [...nameIndex().keys()].filter((name) => name.length > 3).sort((a, b) => b.length - a.length);
  NAME_PATTERN ??= new RegExp(`(?<![\\p{L}])(${names.map(escape).join("|")})(?:ns?|'s|’s)?(?![\\p{L}])`, "giu");
  return NAME_PATTERN;
}

/** The economies a text names, in its own order, so the first one named leads the report. */
function codesIn(text: string): string[] {
  const index = nameIndex();
  return [...text.matchAll(namePattern()), ...text.matchAll(SHORT_FORMS)]
    .sort((a, b) => a.index - b.index)
    .flatMap((match) => index.get(match[1].toLowerCase()) ?? []);
}

/** The names of the economies a text mentions, each once. */
export function economiesIn(text: string): string[] {
  return [...new Set(codesIn(text))].slice(0, 8).map((code) => economy(code).name);
}

/** The economies a request names: from its economies field, else names found in its text. */
export function resolveSampleEconomies(fields: Pick<RequestFields, "economies" | "request">): SampleEconomy[] {
  const index = nameIndex();
  const codes: string[] = [];
  const add = (code: string | undefined) => {
    if (code && !codes.includes(code)) codes.push(code);
  };
  for (const part of fields.economies.split(/,|;|\band\b|&/i)) {
    const token = part.trim();
    if (!token) continue;
    add(index.get(token.toLowerCase()) ?? findTile(token)?.iso3);
  }
  if (codes.length === 0) codesIn(fields.request).forEach(add);
  if (codes.length === 0) add(DEFAULT_ECONOMY);
  return codes.slice(0, 8).map(economy);
}

function escape(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** The years a period names: "2019 to 2023", "2019-2023" or "2020". Defaults to 2019 to 2023. */
export function resolveSampleYears(period: string): number[] {
  const found = (period.match(/\b(19[6-9]\d|20\d\d|2100)\b/g) ?? []).map(Number);
  let from = DEFAULT_YEARS.from;
  let to = DEFAULT_YEARS.to;
  if (found.length === 1) from = to = found[0];
  if (found.length >= 2) {
    from = Math.min(found[0], found[1]);
    to = Math.max(found[0], found[1]);
  }
  from = Math.max(from, to - MAX_YEARS + 1);
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
}

/** `indicator` is the one a widget shows, when the request names any: it decides the range, and its
 *  values differ from those of the request's other indicators. */
export function sampleContext(fields: RequestFields, indicator?: string): SampleContext {
  const words = indicator ?? `${fields.request} ${fields.indicators}`;
  const found = SCALES.find((entry) => entry.pattern.test(words))?.scale ?? DEFAULT_SCALE;
  const scale = indicator ? { ...found, id: `${found.id}|${indicator}` } : found;
  return {
    economies: resolveSampleEconomies(fields),
    years: resolveSampleYears(fields.period),
    scale,
  };
}

// A small seeded generator (mulberry32) over a string hash, so the same input gives the same values.
function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function random(seed: string): () => number {
  let a = hash(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function round(value: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}

/** One economy's sample value for each year. The same economy, scale and year always give the same
 *  value, whatever period is asked for: a base level, a gentle trend from 2000 and a small
 *  year-to-year wobble, kept inside the scale. */
export function sampleSeries(code: string, years: readonly number[], scale: ValueScale): CategoryDatum[] {
  const rand = random(`${code}|${scale.id}`);
  const span = scale.max - scale.min;
  const base = scale.min + span * (0.15 + 0.6 * rand());
  const slope = span * (rand() * 0.016 - 0.004);
  return years.map((year) => {
    const wobble = (random(`${code}|${scale.id}|${year}`)() - 0.5) * scale.drift * span;
    const value = Math.min(scale.max, Math.max(scale.min, base + slope * (year - 2000) + wobble));
    return { label: String(year), value: round(value, scale.decimals) };
  });
}

function latest(code: string, context: SampleContext): number {
  const series = sampleSeries(code, context.years, context.scale);
  return series[series.length - 1]?.value ?? 0;
}

/** The requested economies plus their nearest neighbours on the tile map, up to `limit`. */
function withNeighbours(
  economies: readonly SampleEconomy[],
  limit: number,
  drawableOnly = false
): SampleEconomy[] {
  const out = [...economies];
  const tiles = economies.map((e) => findTile(e.code)).filter((t) => t !== undefined);
  if (tiles.length === 0) return out.slice(0, limit);
  const ranked = MAP_TILES.filter(
    (tile) => !out.some((e) => e.code === tile.iso3) && !(drawableOnly && NO_SHAPE.has(tile.iso3))
  )
    .map((tile) => ({
      tile,
      distance: Math.min(...tiles.map((t) => Math.max(Math.abs(t.row - tile.row), Math.abs(t.col - tile.col)))),
    }))
    .sort((a, b) => a.distance - b.distance || a.tile.iso3.localeCompare(b.tile.iso3));
  for (const { tile } of ranked) {
    if (out.length >= limit) break;
    out.push(economy(tile.iso3));
  }
  return out;
}

const PIE_COUNT = 5;
const STATS_COUNT = 4;
const MAP_COUNT = 24;
const SCATTER_COUNT = 10;

/** Sample content for a data widget, built from the request context. Null for kinds it does not
 *  fill (text and the API's own types). */
export function sampleContentFor(kind: WidgetContent["type"], context: SampleContext): WidgetContent | null {
  const [first] = context.economies;
  const lastYear = context.years[context.years.length - 1];
  const several = context.economies.length > 1;
  const byEconomy = (list: readonly SampleEconomy[]): CategoryDatum[] =>
    list.map((e) => ({ label: e.name, value: latest(e.code, context) }));
  const series = () => sampleSeries(first.code, context.years, context.scale);

  switch (kind) {
    case "line":
    case "area":
      return { type: kind, data: series() };
    case "bar":
    case "datatable":
      return { type: kind, data: several ? byEconomy(context.economies) : series() };
    case "pie":
      return { type: kind, data: byEconomy(withNeighbours(context.economies, PIE_COUNT)) };
    case "stat":
      return {
        type: kind,
        data: [{ label: String(lastYear), value: latest(first.code, context) }],
      };
    case "stats":
      // Several economies: the latest value of each (up to four). One: its last four years.
      return {
        type: kind,
        data: several
          ? byEconomy(context.economies.slice(0, STATS_COUNT))
          : series().slice(-STATS_COUNT),
      };
    case "map":
      return {
        type: kind,
        data: withNeighbours(context.economies, MAP_COUNT, true).map((e) => ({
          label: e.code,
          value: latest(e.code, context),
        })),
      };
    case "scatter": {
      const data: ScatterDatum[] = withNeighbours(context.economies, SCATTER_COUNT).map((e) => {
        const s = sampleSeries(e.code, context.years, context.scale);
        return { label: e.name, x: s[0]?.value ?? 0, y: s[s.length - 1]?.value ?? 0 };
      });
      return { type: kind, data };
    }
    default:
      return null;
  }
}
