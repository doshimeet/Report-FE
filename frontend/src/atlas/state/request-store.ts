// Request state. The request is report input, so it is draft state, not view state (R-30).
// FIXTURE: nothing is sent anywhere; no backend exists.

import { create } from "zustand";

import { SAMPLE_REQUEST, type RequestFields } from "@/atlas/domain/request";

interface RequestState {
  /** True once the new-report form has been submitted: a report context exists. */
  created: boolean;
  create: () => void;
  fields: RequestFields;
  setField: <K extends keyof RequestFields>(key: K, value: RequestFields[K]) => void;
}

export const useRequestStore = create<RequestState>()((set) => ({
  created: false,
  create: () => set({ created: true }),
  fields: SAMPLE_REQUEST,
  setField: (key, value) => set((state) => ({ fields: { ...state.fields, [key]: value } })),
}));
