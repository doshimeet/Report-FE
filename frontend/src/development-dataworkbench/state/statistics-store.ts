import { create } from "zustand";
import { persist } from "zustand/middleware";

import { elementKey, type Calculation } from "@/development-dataworkbench/domain/statistics";

// The calculation chosen for each chart or table. It is worked on in Properties, and the widget shows one
// only when the author puts it there: `placed` (owner request 2026-12-24). The API keeps no such
// field, so the choice is kept in this browser, as the key figure views are (live/designs.ts).
interface Kept extends Calculation {
  placed?: Calculation;
}
interface Calculations {
  byWidget: Record<string, Kept>;
  /** Shows the calculation as it now is in the widget, or with false takes it out. */
  place: (widgetId: string, on: boolean) => void;
  /** The one whose settings were asked for from its widget, until Properties has shown them. */
  asked: string | null;
  ask: (widgetId: string | null) => void;
  set: (widgetId: string, patch: Partial<Calculation>) => void;
  /** The elements of a widget changed places: each calculation follows its element. `from` has the place each
   *  element had, and undefined for a new one. A widget of one element keeps its calculation under its own id. */
  follow: (widgetId: string, from: (number | undefined)[], wasOne: boolean) => void;
}
const NONE: Calculation = { view: "values" };

export const useCalculations = create<Calculations>()(
  persist(
    (set) => ({
      byWidget: {},
      place: (widgetId, on) =>
        set((state) => {
          const now: Kept = { ...(state.byWidget[widgetId] ?? NONE) };
          delete now.placed;
          return { byWidget: { ...state.byWidget, [widgetId]: on ? { ...now, placed: now } : now } };
        }),
      asked: null,
      ask: (widgetId) => set({ asked: widgetId }),
      set: (widgetId, patch) =>
        set((state) => ({ byWidget: { ...state.byWidget, [widgetId]: { ...(state.byWidget[widgetId] ?? NONE), ...patch } } })),
      follow: (widgetId, from, wasOne) =>
        set(({ byWidget }) => {
          const own = (key: string) => key === widgetId || key.startsWith(`${widgetId}#`);
          const next = Object.fromEntries(Object.entries(byWidget).filter(([key]) => !own(key)));
          from.forEach((before, at) => {
            if (before === undefined) return;
            const kept = byWidget[wasOne ? widgetId : elementKey(widgetId, before)];
            if (kept) next[from.length === 1 ? widgetId : elementKey(widgetId, at)] = kept;
          });
          return { byWidget: next };
        }),
    }),
    { name: "atlas-calculations", partialize: ({ byWidget }) => ({ byWidget }) }
  )
);

/** What the widget itself shows. */
export function usePlaced(widgetId: string): Calculation {
  return useCalculations((state) => state.byWidget[widgetId]?.placed ?? NONE);
}

/** What is chosen in Properties. */
export function useCalculation(widgetId: string): Kept {
  return useCalculations((state) => state.byWidget[widgetId] ?? NONE);
}
