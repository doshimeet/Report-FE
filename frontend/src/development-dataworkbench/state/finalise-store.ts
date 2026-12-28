// Finalised versions (R-30): UI-side and simulated. A version is a frozen snapshot of the checks at
// the moment of finalising; the server will own versions later. Never written to the server.

import { useEffect } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { asType } from "@/development-dataworkbench/domain/as-type";

import type { RequestFields } from "@/development-dataworkbench/domain/request";
import type { Reviewer, ReviewRequest } from "@/development-dataworkbench/domain/review";
import type { WidgetModel } from "@/development-dataworkbench/domain/widget";

export interface FinalVersion {
  /** 1, 2, 3 ... one per finalise. */
  number: number;
  /** The report it belongs to, and its revision of that report (1, 2, 3 ...), for the report JSON.
   *  Absent on versions saved before they existed. */
  reportId?: string;
  revision?: number;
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
  /** The review asked for on this version (J1 step 7), or absent. SIMULATED: nobody is notified. */
  review?: ReviewRequest;
}

/** The latest finalised revision of one report, or 0. */
export function lastRevision(versions: readonly FinalVersion[], reportId: string | undefined): number {
  return versions.reduce(
    (last, v) => (reportId !== undefined && v.reportId === reportId ? Math.max(last, v.revision ?? 0) : last),
    0
  );
}

interface FinaliseState {
  /** The latest version (the last of `versions`), or null. */
  version: FinalVersion | null;
  /** Every finalised version, oldest first. Kept for the Reports list. */
  versions: FinalVersion[];
  count: number;
  finalise: (snapshot: Omit<FinalVersion, "number" | "at" | "revision">) => void;
  reset: () => void;
  /** Asks a reviewer to approve the latest version. */
  requestReview: (reviewer: Reviewer, note: string) => void;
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
        revision: lastRevision(state.versions, snapshot.reportId) + 1,
        at: new Date().toISOString(),
      };
      return { count: next.number, version: next, versions: [...state.versions, next] };
    }),
  reset: () => set({ version: null, versions: [], count: 0 }),
  requestReview: (reviewer, note) =>
    set((state) => {
      if (!state.version) return {};
      const review: ReviewRequest = {
        reviewer,
        note: note.trim(),
        requestedAt: new Date().toISOString(),
        status: "requested",
      };
      const version = { ...state.version, review };
      return {
        version,
        versions: state.versions.map((v) => (v.number === version.number ? version : v)),
      };
    }),
}),
    {
      name: "atlas.finalised",
      storage: createJSONStorage(() => sessionStorage, { reviver: asType }),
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
