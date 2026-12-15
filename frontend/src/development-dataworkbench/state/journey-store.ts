// The "Get started" journey's answers (domain/journey.ts). View-and-input state of one visit:
// kept in memory, so a reload starts over. The report request is made from it only at the end.

import { create } from "zustand";

import { EMPTY_ANSWERS, type JourneyAnswers } from "@/development-dataworkbench/domain/journey";

export type JourneyStep = 1 | 2 | 3 | 4;

interface JourneyState {
  step: JourneyStep;
  setStep: (step: JourneyStep) => void;
  answers: JourneyAnswers;
  set: <K extends keyof JourneyAnswers>(key: K, value: JourneyAnswers[K]) => void;
  reset: () => void;
  /** True after "Change my lens" in step 4 sent the person back to step 1: step 1 then offers
   *  "Keep my current lens", which returns to step 4 with every answer as it was. */
  revisiting: boolean;
  changeLens: () => void;
  keepLens: () => void;
}

export const useJourneyStore = create<JourneyState>()((set) => ({
  step: 1,
  setStep: (step) => set({ step }),
  answers: EMPTY_ANSWERS,
  set: (key, value) => set((state) => ({ answers: { ...state.answers, [key]: value } })),
  reset: () => set({ step: 1, answers: EMPTY_ANSWERS, revisiting: false }),
  revisiting: false,
  changeLens: () => set({ step: 1, revisiting: true }),
  keepLens: () => set({ step: 4, revisiting: false }),
}));
