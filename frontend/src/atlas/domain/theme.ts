// Pure TypeScript: no React in the domain layer (R-28).
//
// Colour themes (owner request 2026-12-10), switched from the workspace bar. Each theme re-maps the
// brand tokens (navy, primary, splash, tint) in globals.css under html[data-theme]; "ocean" is the
// default Entity Bank blue and sets no attribute. PROPOSED (R-35).

export const THEMES = ["ocean", "forest", "plum"] as const;
export type ThemeId = (typeof THEMES)[number];

export const DEFAULT_THEME: ThemeId = "ocean";

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === "string" && (THEMES as readonly string[]).includes(value);
}

/** Light or dark, beside the colour theme (owner request 2026-12-12). */
export type ThemeMode = "light" | "dark";
export const THEME_MODES: readonly ThemeMode[] = ["light", "dark"];

/** Swatches shown in the theme menu: the theme's navy and its splash. */
export const THEME_SWATCHES: Record<ThemeId, { base: string; splash: string }> = {
  ocean: { base: "#002244", splash: "#03d7f2" },
  forest: { base: "#0b2e24", splash: "#5ee6a8" },
  plum: { base: "#2a1240", splash: "#f0a8ff" },
};
