// Request state. The request is report input, so it is draft state, not view state (R-30).
// FIXTURE while the API is off. With it on, the request is sent with POST /reports (see atlas/live).

import { create } from "zustand";

import { EMPTY_REQUEST, SAMPLE_REQUEST, type RequestFields } from "@/atlas/domain/request";
import { LIVE } from "@/atlas/live/mode";

interface RequestState {
  /** True once the new-report form has been submitted: a report context exists. */
  created: boolean;
  create: () => void;
  fields: RequestFields;
  setField: <K extends keyof RequestFields>(key: K, value: RequestFields[K]) => void;
  /** A search from the home page: a new report request with the search as its text, so the
   *  new-report form opens on the canvas. */
  startFromSearch: (query: string) => void;
  /** The "Get started" journey made the request: the report exists, and the canvas loads its
   *  proposed pages on arrival instead of opening the new-report form. */
  startFromJourney: (fields: RequestFields) => void;
  /** One-shot: set by the journey, consumed by the canvas when it loads the report. */
  autoLoad: boolean;
  consumeAutoLoad: () => boolean;
}

export const useRequestStore = create<RequestState>()((set, get) => ({
  created: false,
  create: () => set({ created: true }),
  // With the API on, Continue makes a real report, so the form starts empty.
  fields: LIVE ? EMPTY_REQUEST : SAMPLE_REQUEST,
  setField: (key, value) => set((state) => ({ fields: { ...state.fields, [key]: value } })),
  startFromSearch: (query) =>
    set((state) => ({
      created: false,
      fields: { ...state.fields, request: query },
    })),
  startFromJourney: (fields) => set({ created: true, fields, autoLoad: true }),
  autoLoad: false,
  consumeAutoLoad: () => {
    const pending = get().autoLoad;
    if (pending) set({ autoLoad: false });
    return pending;
  },
}));
