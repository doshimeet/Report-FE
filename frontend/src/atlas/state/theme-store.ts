import { useEffect } from "react";
import { create } from "zustand";

import { DEFAULT_THEME, isThemeId, type ThemeId } from "@/atlas/domain/theme";

const KEY = "atlas.theme";

function apply(theme: ThemeId) {
  if (typeof document === "undefined") return;
  if (theme === DEFAULT_THEME) delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
}

type ThemeState = { theme: ThemeId; setTheme: (theme: ThemeId) => void };

// The colour theme. Kept in this browser (localStorage) so it holds across visits; UI-only.
export const useThemeStore = create<ThemeState>()((set) => ({
  theme: DEFAULT_THEME,
  setTheme: (theme) => {
    apply(theme);
    try {
      window.localStorage.setItem(KEY, theme);
    } catch {
      // Storage can be off (private mode): the theme still applies for this visit.
    }
    set({ theme });
  },
}));

/** Reads the saved theme once on load (in _app). */
export function useThemeHydration() {
  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = window.localStorage.getItem(KEY);
    } catch {
      saved = null;
    }
    if (isThemeId(saved)) useThemeStore.getState().setTheme(saved);
  }, []);
}
