// The widgets the person built and saved for reuse. The API keeps no list of structures, so they are kept
// in this browser. A report holds its own copy, so deleting one here changes no report.

import { create } from "zustand";
import { persist } from "zustand/middleware";

import type { ElementKind } from "@/development-dataworkbench/domain/widget-structure";

/** A saved structure names no indicator: it takes one of the report it is added to. */
export interface SavedWidget {
  id: string;
  title: string;
  elements: ElementKind[];
}

interface SavedWidgets {
  saved: SavedWidget[];
  save: (widget: Omit<SavedWidget, "id">) => void;
  remove: (id: string) => void;
}

export const useSavedWidgets = create<SavedWidgets>()(
  persist(
    (set) => ({
      saved: [],
      save: ({ title, elements }) =>
        set((state) => ({ saved: [...state.saved, { id: crypto.randomUUID(), title, elements: [...elements] }] })),
      remove: (id) => set((state) => ({ saved: state.saved.filter((one) => one.id !== id) })),
    }),
    { name: "atlas-saved-widgets" }
  )
);
