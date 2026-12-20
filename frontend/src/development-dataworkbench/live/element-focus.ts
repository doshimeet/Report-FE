// The element picked inside a widget of several elements (owner request 2026-12-20): Properties then shows
// that element's own settings instead of the whole widget's.

import { create } from "zustand";

export interface ElementFocus {
  widgetId: string;
  /** Its place in the widget. */
  at: number;
}

interface ElementFocusState {
  focus: ElementFocus | null;
  pick: (widgetId: string, at: number) => void;
  clear: () => void;
}

export const useElementFocus = create<ElementFocusState>((set) => ({
  focus: null,
  pick: (widgetId, at) => set({ focus: { widgetId, at } }),
  clear: () => set({ focus: null }),
}));
