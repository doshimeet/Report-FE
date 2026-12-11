// Pure TypeScript: no React in the domain layer (R-28).
//
// The lens the story is read through (owner request 2026-12-10), switched in the workspace bar:
// - "mine": what the person chose in the journey.
// - "jobs": the same lens as "mine" (owner, 2026-12-10: "use the rest of context from my lens"),
//   told as Level 1, the jobs story: jobs are the North Star, and the other Scorecard results are
//   the steps toward them, in three groups, with five sectors that can create jobs at scale.
// - "full": every client economy and every outcome area, for the whole Entity Bank Troop.

import { OUTCOME_AREAS, type JourneyAnswers } from "./journey";

export const LENS_SCOPES = ["mine", "jobs", "full"] as const;
export type LensScope = (typeof LENS_SCOPES)[number];

export function isLensScope(value: string): value is LensScope {
  return (LENS_SCOPES as readonly string[]).includes(value);
}

/** The steps toward jobs (owner copy): foundations that make people able to work, an enabling
 *  environment where firms start and grow, and private capital that turns opportunity into payrolls. */
export const JOBS_STEPS = ["foundations", "enabling", "capital"] as const;
export type JobsStep = (typeof JOBS_STEPS)[number];

/** The five sectors with the most potential to create jobs at scale (owner copy). */
export const JOBS_SECTORS = ["agribusiness", "manufacturing", "health", "tourism", "energy"] as const;
export type JobsSector = (typeof JOBS_SECTORS)[number];

/** The journey's answers as the chosen lens reads them. The jobs lens reads them as they are. */
export function scopedAnswers(answers: JourneyAnswers, scope: LensScope): JourneyAnswers {
  if (scope === "full") {
    return { ...answers, regions: [], groups: [], economies: [], outcomes: [...OUTCOME_AREAS], institution: "wbg" };
  }
  return answers;
}
