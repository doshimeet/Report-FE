// The "Get started" journey's answers (domain/journey.ts). View-and-input state of one visit:
// kept in memory, so a reload starts over. The report request is made from it only at the end.

import { create } from "zustand";

import { EMPTY_ANSWERS, type JourneyAnswers } from "@/atlas/domain/journey";

export type JourneyStep = 1 | 2 | 3 | 4;

interface JourneyState {
  step: JourneyStep;
  setStep: (step: JourneyStep) => void;
  answers: JourneyAnswers;
  set: <K extends keyof JourneyAnswers>(key: K, value: JourneyAnswers[K]) => void;
  reset: () => void;
}

export const useJourneyStore = create<JourneyState>()((set) => ({
  step: 1,
  setStep: (step) => set({ step }),
  answers: EMPTY_ANSWERS,
  set: (key, value) => set((state) => ({ answers: { ...state.answers, [key]: value } })),
  reset: () => set({ step: 1, answers: EMPTY_ANSWERS }),
}));
