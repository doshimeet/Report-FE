// Pure TypeScript: no React in the domain layer (R-28).
//
// The lens the story is read through (owner request 2026-12-10), switched in the workspace bar:
// - "mine": what the person chose in the journey.
// - "jobs": their economies, through the outcome areas that most directly create jobs.
// - "full": every client economy and every outcome area, for the whole Entity Bank Troop.
// PROPOSED (R-35): the jobs outcome areas below are a first reading, to confirm with the owner.

import { OUTCOME_AREAS, type JourneyAnswers } from "./journey";

export const LENS_SCOPES = ["mine", "jobs", "full"] as const;
export type LensScope = (typeof LENS_SCOPES)[number];

export function isLensScope(value: string): value is LensScope {
  return (LENS_SCOPES as readonly string[]).includes(value);
}

export const JOBS_OUTCOMES: readonly string[] = [
  "More Private Investment",
  "Sustainable Food Systems",
  "Affordable, Reliable and Sustainable Energy for All",
  "Digital Connectivity",
  "Connected Communities",
];

/** The journey's answers as the chosen lens reads them. */
export function scopedAnswers(answers: JourneyAnswers, scope: LensScope): JourneyAnswers {
  if (scope === "jobs") {
    return { ...answers, outcomes: OUTCOME_AREAS.filter((area) => JOBS_OUTCOMES.includes(area)) };
  }
  if (scope === "full") {
    return { ...answers, regions: [], groups: [], economies: [], outcomes: [...OUTCOME_AREAS], institution: "wbg" };
  }
  return answers;
}
