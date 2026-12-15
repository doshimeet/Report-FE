// Evidence store (R-30): which widget's evidence panel is open. UI-only.

import { create } from "zustand";

interface EvidenceState {
  openWidgetId: string | null;
  open: (widgetId: string) => void;
  close: () => void;
}

export const useEvidenceStore = create<EvidenceState>()((set) => ({
  openWidgetId: null,
  open: (widgetId) => set({ openWidgetId: widgetId }),
  close: () => set({ openWidgetId: null }),
}));
