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
}

export const useRequestStore = create<RequestState>()((set) => ({
  created: false,
  create: () => set({ created: true }),
  // With the API on, Continue makes a real report, so the form starts empty.
  fields: LIVE ? EMPTY_REQUEST : SAMPLE_REQUEST,
  setField: (key, value) => set((state) => ({ fields: { ...state.fields, [key]: value } })),
  startFromSearch: (query) =>
    set((state) => ({ created: false, fields: { ...state.fields, request: query } })),
}));
