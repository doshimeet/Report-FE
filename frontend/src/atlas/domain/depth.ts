// Pure TypeScript: no React in the domain layer (R-28).
//
// The In depth view (owner request 2026-12-10): a left menu of groups (EXPLORE, LEARN, CREATE,
// EXCHANGE) and their items, with "Your lens" on top. Every item is one full-screen section of the
// In depth page; "Report builder" is the canvas editor.

export const DEPTH_GROUPS = [
  { id: "explore", items: ["ourResults", "resultsMap", "resultsNarratives", "developmentContext"] },
  { id: "learn", items: ["knowledgeStories"] },
  { id: "create", items: ["dashboard", "lensArt", "reportBuilder"] },
  { id: "exchange", items: ["shareKnowledge"] },
] as const;

export type DepthGroupId = (typeof DEPTH_GROUPS)[number]["id"];
export type DepthSectionId = "yourLens" | (typeof DEPTH_GROUPS)[number]["items"][number];

/** Every section in page order: Your lens first, then each group's items. */
export const DEPTH_SECTIONS: readonly DepthSectionId[] = [
  "yourLens",
  ...DEPTH_GROUPS.flatMap((group) => group.items),
];

/** The section that holds the canvas editor. */
export const BUILDER_SECTION: DepthSectionId = "reportBuilder";

/** The DOM id of a section, for scrolling and skip links. */
export function depthSectionDomId(id: DepthSectionId): string {
  return `depth-${id}`;
}

export function isDepthSection(value: string): value is DepthSectionId {
  return (DEPTH_SECTIONS as readonly string[]).includes(value);
}

/** Progress through the In depth page: how far down it is scrolled, as a whole percent. It follows
 *  the scroll both ways: 0% at the top, 100% at the end. */
export function depthProgress(scrollTop: number, scrollHeight: number, clientHeight: number): number {
  const range = scrollHeight - clientHeight;
  if (range <= 0) return 0;
  return Math.round(Math.min(Math.max(scrollTop / range, 0), 1) * 100);
}
