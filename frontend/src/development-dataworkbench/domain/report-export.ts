// The report as an export reads it (owner request 2026-12-10, overrides R-36 "Export is PDF only"):
// PDF, Word and PowerPoint share one structure, built here from the print layout. Word and PDF:
// a cover page, a contents page, then the report pages with a header and a footer. PowerPoint: the
// same pages as slides of the page's shape, each widget where the PDF has it (owner request
// 2026-12-13: the layout is kept in the PDF and the slides). Pure (R-28): no React, no DOM.
//
// Page numbers count the cover as page 1 and the contents as page 2, so the PDF footer, the PDF
// contents and Word's page field all agree on the same numbers.

import type { LayoutResult } from "./layout";
import { REPORT_TYPES, type RequestFields } from "./request";
import { widgetHeight, widgetWidth, type WidgetModel } from "./widget";

export const EXPORT_FORMATS = ["pdf", "docx", "pptx", "html"] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

/** Pages before the first report page: the cover and the contents. */
export const FRONT_PAGES = 2;

export interface ExportItem {
  id: string;
  title: string;
  description: string;
  citation: string;
  isSample: boolean;
  /** The words of a section of the report, which the Word file and the web page hold as text and not as a picture. */
  paragraphs?: string[];
  /** Where the widget sits on its page, in page units (the page's top left is 0, 0). */
  box: { x: number; y: number; width: number; height: number };
}

export interface ExportPage {
  /** The page number as printed, cover included. */
  number: number;
  /** What a page of widgets is about, in a report with sections. */
  heading?: string;
  items: ExportItem[];
}

export interface ExportDocument {
  title: string;
  /** The title cut to fit a header line, at a word, with an ellipsis. */
  headerTitle: string;
  /** The report type and audience, under the title on the cover. */
  subtitle: string;
  /** Short facts on the cover: economies, period, version, date. Empty ones are left out. */
  facts: { label: string; value: string }[];
  /** Left of the header on every report page. */
  brand: string;
  /** Pages counted with the cover and contents. */
  totalPages: number;
  /** The size of every page, in the same units as the item boxes. */
  pageSize: { width: number; height: number };
  pages: ExportPage[];
  /** True when any widget shows sample data, so the cover and footer say so (R-37). */
  hasSample: boolean;
}

export interface ExportLabels {
  untitled: string;
  brand: string;
  economies: string;
  period: string;
  version: string;
  versionValue: (n: number) => string;
  date: string;
  untitledWidget: string;
}

export function buildExportDocument({
  widgets,
  layout,
  request,
  versionNumber,
  date,
  labels,
  headingOf,
  paragraphsOf,
}: {
  /** The visible widgets only (R-11). */
  widgets: WidgetModel[];
  /** The multi-page layout of those widgets, the same one the PDF prints. */
  layout: LayoutResult;
  request: RequestFields;
  versionNumber: number | null;
  date: string;
  labels: ExportLabels;
  /** The title of the page a widget is on, for a report with sections. */
  headingOf?: (id: string) => string | undefined;
  /** The words of a section, or undefined for any other widget. */
  paragraphsOf?: (widget: WidgetModel) => string[] | undefined;
}): ExportDocument {
  const byId = new Map(widgets.map((w) => [w.id, w]));
  const pages: ExportPage[] = layout.pages.map((page) => ({
    number: page.index + 1 + FRONT_PAGES,
    ...headingIn(page.widgetIds, headingOf),
    items: page.widgetIds.flatMap((id) => {
      const w = byId.get(id);
      const at = layout.positions[id];
      return w && at
        ? [
            {
              id,
              title: w.title.trim() || labels.untitledWidget,
              description: w.description.trim(),
              citation: w.citation.trim(),
              isSample: w.isSample,
              ...wordsIn(w, paragraphsOf),
              box: {
                x: at.x - page.origin.x,
                y: at.y - page.origin.y,
                width: widgetWidth(w),
                height: widgetHeight(w),
              },
            },
          ]
        : [];
    }),
  }));
  const type = REPORT_TYPES.find((t) => t.id === request.reportTypeId)?.label ?? "";
  const facts = [
    { label: labels.economies, value: request.economies.trim() },
    { label: labels.period, value: request.period.trim() },
    { label: labels.version, value: versionNumber ? labels.versionValue(versionNumber) : "" },
    { label: labels.date, value: date },
  ].filter((fact) => fact.value !== "");
  const title = request.request.trim() || labels.untitled;
  return {
    title,
    headerTitle: shorten(title, 70),
    subtitle: [type, request.audience.trim()].filter(Boolean).join(" · "),
    facts,
    brand: labels.brand,
    totalPages: Math.max(1, layout.pages.length) + FRONT_PAGES,
    pageSize: layout.pages[0]?.size ?? { width: 1024, height: 900 },
    pages,
    hasSample: widgets.some((w) => w.isSample),
  };
}

/** The first title the widgets of a page have. */
function headingIn(ids: readonly string[], headingOf?: (id: string) => string | undefined): { heading?: string } {
  const heading = headingOf && ids.map(headingOf).find(Boolean);
  return heading ? { heading } : {};
}

function wordsIn(widget: WidgetModel, paragraphsOf?: (widget: WidgetModel) => string[] | undefined): { paragraphs?: string[] } {
  const paragraphs = paragraphsOf?.(widget);
  return paragraphs ? { paragraphs } : {};
}

/** A safe file name from the title: letters, digits and hyphens, at most 60 characters. */
export function exportFileName(title: string, format: ExportFormat): string {
  const base =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60)
      .replace(/-+$/g, "") || "report";
  return `${base}.${format}`;
}

/** Text cut at the last word that fits `max` characters, with an ellipsis. */
export function shorten(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max / 2 ? cut.slice(0, space) : cut).replace(/[\s,;:.-]+$/, "")}…`;
}
