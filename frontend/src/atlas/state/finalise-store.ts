// Finalised versions (R-30): UI-side and simulated. A version is a frozen snapshot of the checks at
// the moment of finalising; the server will own versions later. Never written to the server.

import { useEffect } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type { RequestFields } from "@/atlas/domain/request";
import type { WidgetModel } from "@/atlas/domain/widget";

export interface FinalVersion {
  /** 1, 2, 3 ... one per finalise. */
  number: number;
  /** The request line at that moment, so the list tells reports apart. */
  title: string;
  /** Values (visible widgets) that passed their check, and all visible values, at that moment. */
  verified: number;
  total: number;
  /** Cost of the report in US dollars (fixture rates, see domain/cost.ts). */
  costUsd: number;
  /** Per widget: its title and whether it passed, kept so the list does not change afterwards. */
  checks: { id: string; title: string; verified: boolean }[];
  /** The report as it was, so the version can be opened again. */
  widgets: WidgetModel[];
  request: RequestFields;
  /** What the report looked like then. A later difference makes the version stale. */
  signature: string;
  /** ISO time. */
  at: string;
}

interface FinaliseState {
  /** The latest version (the last of `versions`), or null. */
  version: FinalVersion | null;
  /** Every finalised version, oldest first. Kept for the Reports list. */
  versions: FinalVersion[];
  count: number;
  finalise: (snapshot: Omit<FinalVersion, "number" | "at">) => void;
  reset: () => void;
  /** True once the stored versions have been read (client only). */
  ready: boolean;
}

export const useFinaliseStore = create<FinaliseState>()(
  persist(
    (set) => ({
  ready: false,
  version: null,
  versions: [],
  count: 0,
  finalise: (snapshot) =>
    set((state) => {
      const next: FinalVersion = {
        ...snapshot,
        number: state.count + 1,
        at: new Date().toISOString(),
      };
      return { count: next.number, version: next, versions: [...state.versions, next] };
    }),
  reset: () => set({ version: null, versions: [], count: 0 }),
}),
    {
      name: "atlas.finalised",
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({ version: state.version, versions: state.versions, count: state.count }),
      // Read after mount, so the server and first client render match.
      skipHydration: true,
      onRehydrateStorage: () => () => useFinaliseStore.setState({ ready: true }),
    }
  )
);

export function useFinaliseHydration() {
  useEffect(() => {
    void useFinaliseStore.persist.rehydrate();
  }, []);
}
