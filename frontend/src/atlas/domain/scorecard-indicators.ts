// Pure TypeScript: no React in the domain layer (R-28).
//
// The Scorecard's 22 indicators (owner request 2026-12-10): jobs, the North Star, and the
// twenty-one results that are the steps toward it, grouped as the jobs story groups them:
// foundations, an enabling environment and private capital. Shown as stat cards in the Full lens.
// PROPOSED (R-35): the indicator list and its grouping are a first reading, to confirm with the owner.
// FIXTURE (R-26, R-37): every figure is SAMPLE data until the scorecard API exists; the page says so.

import type { JobsStep } from "./lens";

export type IndicatorGroup = "jobs" | JobsStep;
export const INDICATOR_GROUPS: readonly IndicatorGroup[] = ["jobs", "foundations", "enabling", "capital"];

export type IndicatorUnit = "millionPeople" | "thousandFirms" | "usdBillion" | "gigawatts" | "megatonnes";

export interface ScorecardIndicator {
  id: string;
  group: IndicatorGroup;
  unit: IndicatorUnit;
  /** The latest fiscal year's value. */
  value: number;
  /** The value four fiscal years earlier (the start of the period shown). */
  baseline: number;
}

export const SCORECARD_INDICATORS: readonly ScorecardIndicator[] = [
  { id: "jobs", group: "jobs", unit: "millionPeople", value: 18.6, baseline: 11.2 },

  { id: "health", group: "foundations", unit: "millionPeople", value: 214, baseline: 168 },
  { id: "education", group: "foundations", unit: "millionPeople", value: 96, baseline: 71 },
  { id: "socialProtection", group: "foundations", unit: "millionPeople", value: 137, baseline: 109 },
  { id: "water", group: "foundations", unit: "millionPeople", value: 42, baseline: 33 },
  { id: "foodSecurity", group: "foundations", unit: "millionPeople", value: 156, baseline: 118 },
  { id: "farmers", group: "foundations", unit: "millionPeople", value: 23, baseline: 17 },
  { id: "gender", group: "foundations", unit: "millionPeople", value: 64, baseline: 45 },
  { id: "fragility", group: "foundations", unit: "millionPeople", value: 81, baseline: 66 },
  { id: "resilience", group: "foundations", unit: "millionPeople", value: 118, baseline: 87 },

  { id: "electricity", group: "enabling", unit: "millionPeople", value: 31, baseline: 22 },
  { id: "broadband", group: "enabling", unit: "millionPeople", value: 77, baseline: 49 },
  { id: "digitalServices", group: "enabling", unit: "millionPeople", value: 58, baseline: 34 },
  { id: "transport", group: "enabling", unit: "millionPeople", value: 47, baseline: 38 },
  { id: "urban", group: "enabling", unit: "millionPeople", value: 39, baseline: 30 },
  { id: "emissions", group: "enabling", unit: "megatonnes", value: 126, baseline: 84 },

  { id: "capitalMobilised", group: "capital", unit: "usdBillion", value: 42, baseline: 29 },
  { id: "capitalEnabled", group: "capital", unit: "usdBillion", value: 31, baseline: 24 },
  { id: "financialServices", group: "capital", unit: "millionPeople", value: 73, baseline: 52 },
  { id: "smallFirms", group: "capital", unit: "thousandFirms", value: 88, baseline: 61 },
  { id: "guarantees", group: "capital", unit: "usdBillion", value: 8.7, baseline: 5.1 },
  // Renewable capacity is mostly privately financed, so it sits with private capital (9, 6, 6:
  // whole rows of three).
  { id: "renewables", group: "capital", unit: "gigawatts", value: 9.4, baseline: 5.8 },
];

export function indicatorsIn(group: IndicatorGroup): ScorecardIndicator[] {
  return SCORECARD_INDICATORS.filter((indicator) => indicator.group === group);
}
