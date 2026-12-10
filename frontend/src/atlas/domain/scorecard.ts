// Pure TypeScript: no React in the domain layer (R-28).
//
// The At a glance scorecard (owner request 2026-12-10): what "Show my story" opens when the person
// chose At a glance. A fixed layout: a hero with the bottom line and the person's lens, then five
// cards, each with its own slot that holds one widget. The widgets are the editor's own widget kinds,
// reused here as read-only figures.
// FIXTURE (R-26, R-37): every figure below is SAMPLE data until the scorecard API exists. The
// owner's copy quotes 2,138 operations, 39% and the 55/18/15 split; the rest is invented and the page
// says so.

import { INSTITUTIONS, type JourneyAnswers } from "./journey";
import { LAST_YEAR, parsePeriod } from "./request";
import type { WidgetContent } from "./widget";

/** The client economies a lens covers when it names none (the scorecard's whole portfolio). */
export const ALL_CLIENT_ECONOMIES = 143;

export const SCORECARD_CARDS = ["northStar", "whereWeAre", "behindNumbers", "whoBenefits", "progress"] as const;
export type ScorecardCardId = (typeof SCORECARD_CARDS)[number];

/** The widget each card's slot holds: a widget kind and its sample content, dated to the
 *  scorecard's fiscal year so the figures and the title agree. */
export function scorecardWidgets(year: number): Record<ScorecardCardId, WidgetContent> {
  return {
    northStar: { kind: "stat", data: [{ label: `FY${year}`, value: 2138 }] },
    whereWeAre: {
      kind: "stats",
      data: [
        { label: "Infrastructure, M people", value: 312 },
        { label: "Policy reforms", value: 486 },
        { label: "Private capital, US$ bn", value: 42 },
      ],
    },
    behindNumbers: {
      kind: "text",
      body:
        "Kenya: 1.2 million more farmers sell to formal markets.\n" +
        "Bangladesh: 400,000 women join the garment workforce with childcare support.\n" +
        "Peru: small firms cut the time to register from 30 days to 2.",
    },
    whoBenefits: {
      kind: "stats",
      data: [
        { label: "Women and girls, %", value: 55 },
        { label: "Young people, %", value: 18 },
        { label: "Disability-inclusive, %", value: 15 },
      ],
    },
    // Extreme poverty in fragile and conflict-affected economies, the last five fiscal years.
    progress: {
      kind: "bar",
      data: [48, 45, 43, 41, 39].map((value, index) => ({ label: `FY${year - 4 + index}`, value })),
    },
  };
}

/** The short institution name the scorecard is titled with ("WBG Scorecard FY2023"). */
const SHORT_NAMES: Record<string, string> = { wbg: "WBG", wb: "World Bank", ifc: "IFC", miga: "MIGA" };

export function scorecardInstitution(id: string): { short: string; label: string } {
  const label = INSTITUTIONS.find((option) => option.id === id)?.label ?? INSTITUTIONS[0].label;
  return { short: SHORT_NAMES[id] ?? SHORT_NAMES.wbg, label };
}

/** The fiscal year the scorecard reports: the end of the request's period. */
export function scorecardYear(period: string): number {
  return parsePeriod(period).to ?? LAST_YEAR;
}

/** The lens line: the chosen economies (or the whole portfolio) and the institution. */
export function lensParts(answers: Pick<JourneyAnswers, "economies" | "institution">, fallbackEconomies: string): {
  economies: string[];
  institution: string;
} {
  const named = answers.economies.length
    ? answers.economies
    : fallbackEconomies
        .split(",")
        .map((name) => name.trim())
        .filter(Boolean);
  return { economies: named, institution: scorecardInstitution(answers.institution).label };
}
