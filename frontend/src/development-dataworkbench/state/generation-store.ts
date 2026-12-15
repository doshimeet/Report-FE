// Generation run state (R-30): UI-side, simulated. Never written to the server. The stage of each
// widget is data (R-27), so the widget shell only reads it.

import { create } from "zustand";

import type { RunStage } from "@/development-dataworkbench/domain/generation";

interface GenerationState {
  /** Stage per widget id. Empty until a run starts. Hidden widgets are not part of a run (R-11). */
  stages: Record<string, RunStage>;
  /** Bumped on each run start, so a status line can tell a new run apart. */
  runId: number;
  begin: (ids: string[]) => void;
  /** Adds one widget to the current run (queued) without resetting the others. */
  track: (id: string) => void;
  setStage: (id: string, stage: RunStage) => void;
  clear: () => void;
}

export const useGenerationStore = create<GenerationState>()((set) => ({
  stages: {},
  runId: 0,
  begin: (ids) =>
    set((state) => ({
      stages: Object.fromEntries(ids.map((id) => [id, "queued" as RunStage])),
      runId: state.runId + 1,
    })),
  track: (id) => set((state) => ({ stages: { ...state.stages, [id]: "queued" } })),
  setStage: (id, stage) =>
    set((state) => (id in state.stages ? { stages: { ...state.stages, [id]: stage } } : state)),
  clear: () => set({ stages: {} }),
}));
