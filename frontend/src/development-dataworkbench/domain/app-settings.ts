// Pure TypeScript: no React in the domain layer (R-28).
//
// The settings of the report as an application of its own (owner request 2026-12-24), so that its JSON holds all
// another product needs to show it. The author chooses some; any other follows the default here. The JSON has them
// all, with the defaults filled in. Never a key, a token or a password: the product brings its own access.

import { SOURCES } from "./request";
import { DEFAULT_THEME, type ThemeId, type ThemeMode } from "./theme";

/** fixed: the figures as they were when it was published. live: read from the source again. */
export const DATA_MODES = ["fixed", "live"] as const;
export type DataMode = (typeof DATA_MODES)[number];

/** What the author chose. A setting left out or null follows the default. */
export interface AppSettings {
  theme?: { name: ThemeId; mode: ThemeMode } | null;
  language?: "en" | null;
  /** The ID of the page that opens first. */
  start_page?: string | null;
  data?: DataMode | null;
}

/** The settings as the JSON has them: every one of them. */
export interface SettledSettings {
  theme: { name: ThemeId; mode: ThemeMode };
  language: "en";
  sources: { id: string; name: string }[];
  /** The ID of a page in the JSON. Null for a report without pages. */
  start_page: string | null;
  data: DataMode;
}

export function settleSettings(chosen: AppSettings, sourceIds: readonly string[], pageIds: readonly string[]): SettledSettings {
  // The page chosen may have been deleted since: the first one opens.
  const start = chosen.start_page && pageIds.includes(chosen.start_page) ? chosen.start_page : (pageIds[0] ?? null);
  return {
    theme: chosen.theme ?? { name: DEFAULT_THEME, mode: "light" },
    language: chosen.language ?? "en",
    sources: sourceIds.map((id) => ({ id, name: SOURCES.find((source) => source.id === id)?.label ?? id })),
    start_page: start,
    data: chosen.data ?? "fixed",
  };
}
