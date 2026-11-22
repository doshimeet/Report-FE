// Builds the proposed report structure as widgets (R-29): the page list comes from the domain, the
// titles and placeholder copy from the catalogue, the widget defaults from the registry. Every widget
// is marked `proposed`, so it shows "no data yet" until Generate runs.

import { getPageTemplate, templatePositions } from "@/atlas/domain/page-template";
import { proposedPages } from "@/atlas/domain/proposal";
import {
  WIDGET_GAP,
  WIDGET_HEIGHT,
  createWidgetId,
  type Point,
  type WidgetModel,
} from "@/atlas/domain/widget";

import { createTemplateWidgets } from "./page-template-registry";

const ORIGIN: Point = { x: 40, y: 40 };
const ROWS_PER_PAGE = 2;

export function createProposal(reportTypeId: string): WidgetModel[] {
  const widgets: WidgetModel[] = [];
  let y = ORIGIN.y;
  for (const templateId of proposedPages(reportTypeId)) {
    const template = getPageTemplate(templateId);
    const positions = templatePositions(template, { x: ORIGIN.x, y });
    createTemplateWidgets(template).forEach((entry, index) => {
      widgets.push({
        id: createWidgetId(),
        position: positions[index],
        size: entry.size,
        ...entry.draft,
        proposed: true,
        ...(index === 0 ? { pageBreakBefore: true } : {}),
      });
    });
    y += ROWS_PER_PAGE * (WIDGET_HEIGHT + WIDGET_GAP);
  }
  return widgets;
}
