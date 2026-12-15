// Pure TypeScript: no React, no strings (R-28, R-23).
//
// The proposed structure of a report: which pages the canvas opens with, chosen from the report type
// of the request. Each page is a page template, so the pages, the widget kinds and the sizes are
// all existing building blocks. A proposal carries no data: the widgets are placeholders until
// Generate runs. PROPOSED mapping (R-35): the real proposal will come from the server (the outline
// step of the pipeline), and this table stands in for it.

import type { PageTemplateId } from "./page-template";

const PROPOSED_PAGES: Record<string, readonly PageTemplateId[]> = {
  "country-profile": ["text", "text-chart", "chart"],
  "comparative-analysis": ["text-chart", "text-chart", "chart"],
  "thematic-brief": ["text", "text-diagram", "text-chart"],
  // A blank start: the person builds the structure.
  "from-scratch": [],
};

/** The page templates to open the canvas with, in page order. Unknown types get a short default. */
export function proposedPages(reportTypeId: string): readonly PageTemplateId[] {
  return PROPOSED_PAGES[reportTypeId] ?? ["text", "chart"];
}
