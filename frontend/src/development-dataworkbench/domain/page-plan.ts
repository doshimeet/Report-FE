// Pure TypeScript: no React, no strings (R-28, R-23).
//
// The pages of a guided report before it is made (owner request 2026-12-23): the sections and the widgets as they
// follow each other on its pages. The preview of the Layout step, the pages it counts and the picture of the report
// being made all come from here, by the rules the canvas follows, so no page is shown that will not be there. The
// text of a section is not written yet, so its height is a usual one.

import { CARD_GIVE, CHART_GIVE, NO_GIVE, fitPages, type FitItem } from "./page-fit";
import { FINDINGS, type ReportSection } from "./report-sections";
import { heightFollowsContent, placedSize, type SharedLayout } from "./structure-layout";
import { MAX_WIDGET_HEIGHT, PAGE_WIDTH, WIDGET_WIDTH, type WidgetSize } from "./widget";
import type { WidgetStructure } from "./widget-structure";

/** The usual height of each section, its heading included. PROPOSED (R-35): measured on reports made so far. */
const SECTION_HEIGHTS: Record<string, number> = { contents: 170, introduction: 170, overview: 210, comparison: 220, conclusion: 200, sources: 160 };
const OWN_SECTION_HEIGHT = 180;

export type PlannedPart = FitItem & ({ section: ReportSection } | { section?: undefined; widget: WidgetStructure; size: WidgetSize });

const ofSection = (section: ReportSection): PlannedPart => ({
  id: section.id,
  section,
  width: PAGE_WIDTH,
  height: SECTION_HEIGHTS[section.id] ?? OWN_SECTION_HEIGHT,
  give: NO_GIVE,
});

function ofWidget(widget: WidgetStructure, shared: SharedLayout): PlannedPart {
  const { size, height } = placedSize(widget, shared);
  // A height the author chose stays as it is.
  const give = widget.height !== undefined || heightFollowsContent(widget) ? NO_GIVE : widget.elements.length === 1 ? CHART_GIVE : CARD_GIVE;
  return { id: widget.id, widget, size, width: WIDGET_WIDTH[size], height, give };
}

/** What is on each page, in order. Freeform is one page of all. No page for a report with nothing in it. */
export function plannedPages(widgets: readonly WidgetStructure[], shared: SharedLayout, sections: readonly ReportSection[] = [{ id: FINDINGS }]): PlannedPart[][] {
  const parts = sections.flatMap((section) => (section.id === FINDINGS ? widgets.map((widget) => ofWidget(widget, shared)) : [ofSection(section)]));
  if (shared.freeform) return parts.length > 0 ? [parts] : [];
  return fitPages(parts, MAX_WIDGET_HEIGHT).map(({ items }) => items);
}
