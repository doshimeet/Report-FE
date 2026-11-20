// Pure TypeScript: no React in the domain layer (R-28).
// The widget generation stages. Stage is data, so every state can be shown without a generator
// (R-27). The schedule below is a SIMULATION: no backend exists, so a timer plays the part of the
// pipeline. Failure reasons will be codes mapped to catalogue text (R-33, open question).

export const RUN_STAGES = ["queued", "loading", "writing", "done", "failed"] as const;
export type RunStage = (typeof RUN_STAGES)[number];

/** Whether a stage is still in progress (the content is not ready). */
export function isBusy(stage: RunStage | undefined): boolean {
  return stage === "queued" || stage === "loading" || stage === "writing";
}

/** One simulated step: at `at` ms after the run starts, the widget moves to `stage`. */
export interface ScheduleStep {
  at: number;
  stage: RunStage;
}

// PROPOSED simulation timings (R-35): a new widget starts every 900ms, loading takes 1600ms plus up
// to 1000ms, writing 1400ms. Only text widgets have a writing step.
export const START_EVERY_MS = 900;
const LOAD_BASE_MS = 1600;
const LOAD_EXTRA_MS = 500;
const WRITE_MS = 1400;

/** The mock claim count shown in "Writing from N claims". A fixture, not a data value. */
export const MOCK_CLAIM_COUNT = 5;

export interface SimulatedWidget {
  id: string;
  /** Text widgets pass through "writing"; charts go straight from loading to done. */
  writes: boolean;
}

/** The step list for one widget at the given position in the run. `fails` ends it in "failed". */
export function widgetSchedule(index: number, writes: boolean, fails: boolean): ScheduleStep[] {
  const loadAt = index * START_EVERY_MS;
  const loadEnd = loadAt + LOAD_BASE_MS + (index % 3) * LOAD_EXTRA_MS;
  const steps: ScheduleStep[] = [{ at: loadAt, stage: "loading" }];
  if (fails) return [...steps, { at: loadEnd, stage: "failed" }];
  if (writes) {
    return [...steps, { at: loadEnd, stage: "writing" }, { at: loadEnd + WRITE_MS, stage: "done" }];
  }
  return [...steps, { at: loadEnd, stage: "done" }];
}

/** The retry always succeeds in the simulation. Steps are relative to the retry press. */
export function retrySchedule(writes: boolean): ScheduleStep[] {
  const steps: ScheduleStep[] = [{ at: 0, stage: "loading" }];
  if (writes) {
    return [...steps, { at: LOAD_BASE_MS, stage: "writing" }, { at: LOAD_BASE_MS + WRITE_MS, stage: "done" }];
  }
  return [...steps, { at: LOAD_BASE_MS, stage: "done" }];
}

/** Which widget fails in the demo: the fourth when there are more than three, otherwise the first
 *  chart (so the text widget still shows its "writing" state), otherwise the last. `writes` tells
 *  which widgets are text, in run order. */
export function failingIndex(writes: readonly boolean[]): number {
  if (writes.length === 0) return -1;
  if (writes.length > 3) return 3;
  const chart = writes.findIndex((w) => !w);
  return chart === -1 ? writes.length - 1 : chart;
}

export interface RunCounts {
  total: number;
  done: number;
  failed: number;
  finished: boolean;
}

export function countRun(stages: Record<string, RunStage>, ids: readonly string[]): RunCounts {
  let total = 0;
  let done = 0;
  let failed = 0;
  let busy = 0;
  for (const id of ids) {
    const stage = stages[id];
    if (!stage) continue;
    total += 1;
    if (stage === "done") done += 1;
    else if (stage === "failed") failed += 1;
    else busy += 1;
  }
  return { total, done, failed, finished: total > 0 && busy === 0 };
}
