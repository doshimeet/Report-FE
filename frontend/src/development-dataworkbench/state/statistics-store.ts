import { create } from "zustand";
import { persist } from "zustand/middleware";

import type { Calculation } from "@/development-dataworkbench/domain/statistics";

// The calculation each chart or table widget shows instead of its values. The API keeps no such
// field, so the choice is kept in this browser, as the key figure views are (live/designs.ts).
interface Calculations {
  byWidget: Record<string, Calculation>;
  set: (widgetId: string, patch: Partial<Calculation>) => void;
}
const NONE: Calculation = { view: "values" };

export const useCalculations = create<Calculations>()(
  persist(
    (set) => ({
      byWidget: {},
      set: (widgetId, patch) =>
        set((state) => ({ byWidget: { ...state.byWidget, [widgetId]: { ...(state.byWidget[widgetId] ?? NONE), ...patch } } })),
    }),
    { name: "atlas-calculations" }
  )
);

export function useCalculation(widgetId: string): Calculation {
  return useCalculations((state) => state.byWidget[widgetId] ?? NONE);
}
