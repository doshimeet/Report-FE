import { useEffect } from "react";
import { create } from "zustand";

import { DEFAULT_THEME, isThemeId, type ThemeId, type ThemeMode } from "@/development-dataworkbench/domain/theme";

// public/theme.js reads the same two keys before the first paint.
const KEY = "atlas.theme";
const MODE_KEY = "atlas.mode";

function save(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage can be off (private mode): the choice still applies for this visit.
  }
}

type ThemeState = {
  theme: ThemeId;
  setTheme: (theme: ThemeId) => void;
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
};

// The colour theme and the light or dark mode. Kept in this browser (localStorage) so they hold
// across visits; UI-only.
export const useThemeStore = create<ThemeState>()((set) => ({
  theme: DEFAULT_THEME,
  setTheme: (theme) => {
    if (theme === DEFAULT_THEME) delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
    save(KEY, theme);
    set({ theme });
  },
  mode: "light",
  setMode: (mode) => {
    document.documentElement.classList.toggle("dark", mode === "dark");
    save(MODE_KEY, mode);
    set({ mode });
  },
}));

/** Reads the saved choices once on load (in _app). */
export function useThemeHydration() {
  useEffect(() => {
    try {
      const theme = window.localStorage.getItem(KEY);
      if (isThemeId(theme)) useThemeStore.getState().setTheme(theme);
      if (window.localStorage.getItem(MODE_KEY) === "dark") useThemeStore.getState().setMode("dark");
    } catch {
      // Storage is off: the defaults stay.
    }
  }, []);
}
