// Builds the proposed report structure as widgets (R-29): the page list comes from the domain, the
// titles and placeholder copy from the catalogue, the widget defaults from the registry. Every widget
// is marked `proposed`, so it shows "no data yet" until Generate runs.

import { applyArrangement, arrangementHeight, getArrangement, type PageArrangementId } from "@/development-dataworkbench/domain/page-layout";
import { getPageTemplate, templatePositions, type PageTemplateId } from "@/development-dataworkbench/domain/page-template";
import { proposedPages } from "@/development-dataworkbench/domain/proposal";
import { REPORT_TYPES, SOURCES, parseIndicators, fieldLabelFor, type RequestFields } from "@/development-dataworkbench/domain/request";
import {
  PAGE_WIDTH,
  WIDGET_GAP,
  WIDGET_HEIGHT,
  WIDGET_WIDTH,
  createWidgetId,
  type Point,
  type WidgetModel,
} from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";

import { createTemplateWidgets } from "./page-template-registry";

const ORIGIN: Point = { x: 40, y: 40 };
const ROWS_PER_PAGE = 2;

const t = messages.guidedFlow.text;

// What each text widget of a template is for, in reading order, so a report made from a full request
// opens with text about that request rather than placeholder copy.
const TEXT_ROLES: Record<PageTemplateId, readonly (keyof typeof t)[]> = {
  "header-charts": ["introduction", "notes"],
  "key-figures": ["introduction"],
  "data-table": ["introduction", "notes"],
  text: ["introduction", "findings", "notes"],
  chart: ["findings", "notes"],
  "text-chart": ["introduction", "notes"],
  "text-diagram": ["introduction", "notes"],
};

/** The widgets of a full request (the guided flow): those of each template, in order, at the chosen
 *  size, with the text written from the request. They fill a page before the next one starts (owner
 *  request 2026-12-12), so no page break is set. It is SAMPLE text (R-37) and states no figures. */
export function createPlannedPages(
  templates: readonly PageTemplateId[],
  layout: PageArrangementId,
  fields: RequestFields
): WidgetModel[] {
  const arrangement = getArrangement(layout);
  const context = {
    request: fields.request.trim(),
    type: fieldLabelFor(REPORT_TYPES, fields.reportTypeId).toLowerCase(),
    economies: fields.economies.trim(),
    period: fields.period.trim(),
    indicators: parseIndicators(fields.indicators).join(", "),
    audience: fields.audience.trim(),
    sources: SOURCES.filter((s) => fields.sources.includes(s.id)).map((s) => s.label).join(", "),
  };
  // The data widgets show the request's indicators in turn, so each one named has a widget while
  // there are enough of them. The generator reads the indicator from the title (use-flow finish).
  const indicators = parseIndicators(fields.indicators);
  let shown = 0;
  const rowStep = arrangementHeight(arrangement) + WIDGET_GAP;
  let y = ORIGIN.y;
  return templates.flatMap((id, page) => {
    let text = 0;
    const made = createTemplateWidgets(getPageTemplate(id)).map((entry): WidgetModel => {
      const widget: WidgetModel = {
        id: createWidgetId(),
        position: ORIGIN,
        size: entry.size,
        ...entry.draft,
        proposed: true,
      };
      if (entry.draft.content.kind !== "text") {
        return indicators.length ? { ...widget, title: indicators[shown++ % indicators.length] } : widget;
      }
      const role = TEXT_ROLES[id][text++] ?? "notes";
      const copy = t[role](context, page === 0);
      return { ...widget, title: copy.title, content: { kind: "text", body: copy.body } };
    });
    const sized = applyArrangement(made, arrangement);
    // The freeform places: rows filled left to right at the final sizes.
    let x = 0;
    const placed = sized.map((widget) => {
      const width = WIDGET_WIDTH[widget.size];
      if (x > 0 && x + width > PAGE_WIDTH + 0.001) {
        x = 0;
        y += rowStep;
      }
      const position = { x: ORIGIN.x + x, y };
      x += width + WIDGET_GAP;
      return { ...widget, position };
    });
    y += rowStep;
    return placed;
  });
}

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
      });
    });
    y += ROWS_PER_PAGE * (WIDGET_HEIGHT + WIDGET_GAP);
  }
  return widgets;
}
