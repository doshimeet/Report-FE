// Pure TypeScript: no React in the domain layer (R-28).
//
// Sample widgets for the In depth sections (owner request 2026-12-10: "for demo purpose"). Every
// figure here is a placeholder until the results data is connected, and the page labels it as
// sample (R-37). The figures are derived from the economy codes, so a lens always draws the same
// picture. PROPOSED (R-35): which widget fits which section.

import type { DepthSectionId } from "@/development-dataworkbench/domain/depth";
import { tileForName } from "@/development-dataworkbench/domain/tile-map";
import { ADD_ORIGIN, lowestFreeY, type WidgetContent, type WidgetDraft, type WidgetModel, type WidgetSize } from "@/development-dataworkbench/domain/widget";

export interface DepthWidget {
  id: string;
  title: string;
  content: WidgetContent;
  /** Full width of the section, or half of it from 1024px. */
  wide?: boolean;
}

/** A sample of client economies for a lens without named ones (the full lens, or regions only). */
const SAMPLE_ECONOMIES = [
  "KEN", "ETH", "NGA", "GHA", "TZA", "UGA", "COD", "MOZ", "SEN", "CMR", "MDG", "ZMB",
  "IND", "BGD", "PAK", "NPL", "IDN", "PHL", "VNM", "MMR", "EGY", "MAR", "JOR", "IRQ",
  "COL", "PER", "BRA", "MEX", "HTI", "UKR", "TUR", "UZB",
];

/** A stable sample figure for an economy code, between min and max. */
function sampleValue(code: string, min: number, max: number): number {
  let hash = 0;
  for (const char of code) hash = (hash * 31 + char.charCodeAt(0)) % 9973;
  return Math.round(min + (hash % 1000) / 1000 * (max - min));
}

export interface DepthWidgetInput {
  /** Economy names from the lens; empty means every client economy. */
  economies: string[];
  outcomes: string[];
  year: number;
}

function lensCodes(economies: string[]): string[] {
  const codes = economies.flatMap((name) => {
    const tile = tileForName(name);
    return tile ? [tile.iso3] : [];
  });
  return codes.length ? codes : SAMPLE_ECONOMIES;
}

/** Short chart labels for the outcome areas; an unknown area keeps its full name. */
const SHORT_OUTCOMES: Record<string, string> = {
  "Green and Blue Planet and Resilient Populations": "Green and blue planet",
  "Sustainable Food Systems": "Food systems",
  "Connected Communities": "Connected communities",
  "Digital Connectivity": "Digital connectivity",
  "Digital Services": "Digital services",
  "Gender Equality": "Gender equality",
  "More Private Investment": "Private investment",
  "Inclusive and Equitable Water and Sanitation Services": "Water and sanitation",
  "Affordable, Reliable and Sustainable Energy for All": "Energy for all",
  "Better Lives for People in Fragility, Conflict, and Violence": "Fragility and conflict",
};
const shortOutcome = (area: string) => SHORT_OUTCOMES[area] ?? area;

const years = (to: number) => Array.from({ length: 5 }, (_, i) => `FY${to - 4 + i}`);

/** The sample widgets of each section; a section with none keeps its empty slot. */
export function depthWidgets({ economies, outcomes, year }: DepthWidgetInput): Partial<Record<DepthSectionId, DepthWidget[]>> {
  const codes = lensCodes(economies);
  return {
    yourLens: [
      {
        id: "lens-map",
        title: "Operations in your lens, by economy",
        content: { kind: "map", data: codes.map((code) => ({ label: code, value: sampleValue(code, 4, 60) })) },
        wide: true,
      },
    ],
    ourResults: [
      {
        id: "results-headline",
        title: `Results achieved by FY${year}`,
        content: {
          kind: "stats",
          data: [
            { label: "People with better jobs, M", value: 18 },
            { label: "Farmers supported, M", value: 9 },
            { label: "People with electricity, M", value: 31 },
          ],
        },
        wide: true,
      },
      {
        id: "results-outcomes",
        title: "Operations by outcome area",
        content: {
          kind: "bar",
          data: outcomes.slice(0, 6).map((area) => ({ label: shortOutcome(area), value: sampleValue(area, 40, 220) })),
        },
        wide: true,
      },
    ],
    resultsMap: [
      {
        id: "results-map",
        title: "People reached, millions",
        content: { kind: "map", data: codes.map((code) => ({ label: code, value: sampleValue(`${code}-reach`, 1, 40) })) },
        wide: true,
      },
    ],
    resultsNarratives: [
      {
        id: "narratives",
        title: "Stories from the ground",
        content: {
          kind: "text",
          body: [
            "Kenya: 1.2 million more farmers now sell to formal markets, with mobile payments and new roads to the markets.",
            "Bangladesh: 400,000 women joined the garment workforce, helped by childcare support and safer transport.",
            "Peru: small firms now register in 2 days instead of 30, and 60,000 more have done so.",
          ].join("\n\n"),
        },
      },
      {
        id: "narratives-reach",
        title: "Who the stories reached",
        content: {
          kind: "pie",
          data: [
            { label: "Women and girls", value: 55 },
            { label: "Young people", value: 18 },
            { label: "Everyone else", value: 27 },
          ],
        },
      },
    ],
    developmentContext: [
      {
        id: "context-poverty",
        title: "Extreme poverty in fragile economies, %",
        content: { kind: "line", data: years(year).map((label, i) => ({ label, value: [48, 45, 43, 41, 39][i] })) },
      },
      {
        id: "context-growth",
        title: "GDP growth, %",
        content: { kind: "area", data: years(year).map((label, i) => ({ label, value: [3.1, -1.8, 4.6, 3.9, 3.4][i] })) },
      },
    ],
    knowledgeStories: [
      {
        id: "knowledge-table",
        title: "Knowledge products by topic",
        content: {
          kind: "datatable",
          data: [
            { label: "Jobs and growth", value: 64 },
            { label: "Climate and resilience", value: 52 },
            { label: "Gender", value: 31 },
            { label: "Digital", value: 27 },
            { label: "Fragility", value: 22 },
          ],
        },
        wide: true,
      },
    ],
    dashboard: [
      {
        id: "dashboard-figures",
        title: "Figures you follow",
        content: {
          kind: "stats",
          data: [
            { label: "Operations", value: 2138 },
            { label: "Commitments, US$ bn", value: 117 },
            { label: "Economies", value: economies.length || 143 },
          ],
        },
        wide: true,
      },
      {
        id: "dashboard-trend",
        title: "Commitments by year, US$ bn",
        content: { kind: "bar", data: years(year).map((label, i) => ({ label, value: [98, 104, 109, 113, 117][i] })) },
        wide: true,
      },
    ],
    lensArt: [
      {
        id: "lens-art",
        title: "Your outcome areas, as a share of operations",
        content: {
          kind: "pie",
          data: outcomes.slice(0, 6).map((area) => ({ label: shortOutcome(area), value: sampleValue(area, 40, 220) })),
        },
        wide: true,
      },
    ],
  };
}

// "Add to report" (owner request 2026-12-10): an In depth widget is copied to the end of the report
// with its content as it is (still sample data, R-37). Its id starts with the depth widget's id, so
// the section can tell it is already in the report, and stops telling once it is deleted there.
const REPORT_PREFIX = "depth:";

export function reportWidgetFrom(
  widget: DepthWidget,
  base: WidgetDraft & { height?: number },
  size: WidgetSize,
  existing: WidgetModel[],
  unique: string
): WidgetModel {
  return {
    ...base,
    id: `${REPORT_PREFIX}${widget.id}:${unique}`,
    position: { x: ADD_ORIGIN.x, y: lowestFreeY(existing) },
    size: widget.wide ? "full" : size,
    title: widget.title,
    content: widget.content,
    isSample: true,
    hidden: false,
  };
}

/** The ids of the In depth widgets that are in the report now. */
export function depthIdsInReport(widgets: WidgetModel[]): Set<string> {
  const ids = new Set<string>();
  for (const w of widgets) {
    if (w.id.startsWith(REPORT_PREFIX)) ids.add(w.id.slice(REPORT_PREFIX.length).split(":")[0] ?? "");
  }
  return ids;
}
