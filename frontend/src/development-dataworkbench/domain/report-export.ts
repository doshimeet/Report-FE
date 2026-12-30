// The report as an export reads it (owner request 2026-12-10, overrides R-36 "Export is PDF only"):
// PDF, Word and PowerPoint share one structure, built here from the print layout. Word and PDF:
// a cover page, a contents page, then the report pages with a header and a footer. PowerPoint: the
// same pages as slides of the page's shape, each widget where the PDF has it (owner request
// 2026-12-13: the layout is kept in the PDF and the slides). Pure (R-28): no React, no DOM.
//
// Page numbers count the cover as page 1 and the contents as page 2, so the PDF footer, the PDF
// contents and Word's page field all agree on the same numbers.

import type { LayoutResult } from "./layout";
import { resolveEdges, type PageEdges, type ResolvedEdges } from "./page-edges";
import { REPORT_TYPES, type RequestFields } from "./request";
import { widgetHeight, widgetWidth, type WidgetModel } from "./widget";
import type { ResolvedSectionStyle } from "./widget-sections";

export const EXPORT_FORMATS = ["pdf", "docx", "pptx", "html"] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

/** Pages before the first report page: the cover and the contents. */
export const FRONT_PAGES = 2;

/** The words of a text widget with the format they have on the canvas, which Word and the web page hold as text. */
export interface ExportText {
  /** The heading of a section of the report. Absent for any other text. */
  heading?: string;
  blocks: { type: "paragraph" | "heading" | "bullet" | "number"; text: string }[];
  style: ResolvedSectionStyle;
}

export interface ExportItem {
  id: string;
  title: string;
  description: string;
  citation: string;
  isSample: boolean;
  /** Only for a text: any other widget is the picture of what the canvas shows. */
  text?: ExportText;
  /** Where the widget sits on its page, in page units (the page's top left is 0, 0). */
  box: { x: number; y: number; width: number; height: number };
}

export interface ExportPage {
  /** The page number as printed, cover included. */
  number: number;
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
  /** The product, on the cover. */
  brand: string;
  /** The header and footer of every page after the cover. */
  edges: ResolvedEdges;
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
  sampleFooter: string;
  /** The page number, with the marks of domain/page-edges. */
  pageField: string;
}

export function buildExportDocument({
  widgets,
  layout,
  request,
  versionNumber,
  date,
  labels,
  textOf,
  edges = {},
}: {
  /** The visible widgets only (R-11). */
  widgets: WidgetModel[];
  /** The multi-page layout of those widgets, the same one the PDF prints. */
  layout: LayoutResult;
  request: RequestFields;
  versionNumber: number | null;
  date: string;
  labels: ExportLabels;
  /** The words of a text widget, or undefined for any other widget. */
  textOf?: (widget: WidgetModel) => ExportText | undefined;
  /** What the author chose for the header and footer. */
  edges?: PageEdges;
}): ExportDocument {
  const byId = new Map(widgets.map((w) => [w.id, w]));
  const pages: ExportPage[] = layout.pages.map((page) => ({
    number: page.index + 1 + FRONT_PAGES,
    items: page.widgetIds.flatMap((id) => {
      const w = byId.get(id);
      const at = layout.positions[id];
      const text = w && textOf?.(w);
      return w && at
        ? [
            {
              id,
              title: w.title.trim() || labels.untitledWidget,
              description: w.description.trim(),
              citation: w.citation.trim(),
              isSample: w.isSample,
              ...(text ? { text } : {}),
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
  const headerTitle = shorten(title, 70);
  const hasSample = widgets.some((w) => w.isSample);
  return {
    title,
    headerTitle,
    subtitle: [type, request.audience.trim()].filter(Boolean).join(" · "),
    facts,
    brand: labels.brand,
    edges: resolveEdges(edges, { brand: labels.brand, title: headerTitle, page: labels.pageField, sampleNote: hasSample ? labels.sampleFooter : "" }),
    totalPages: Math.max(1, layout.pages.length) + FRONT_PAGES,
    pageSize: layout.pages[0]?.size ?? { width: 1024, height: 900 },
    pages,
    hasSample,
  };
}

/** The rows of a page, as the canvas has them: the widgets that start at one height, from left to right. */
export function rowsOf(items: readonly ExportItem[]): ExportItem[][] {
  const rows = new Map<number, ExportItem[]>();
  for (const item of items) rows.set(item.box.y, [...(rows.get(item.box.y) ?? []), item]);
  return [...rows].sort(([a], [b]) => a - b).map(([, row]) => row.toSorted((a, b) => a.box.x - b.box.x));
}

/** The source of a widget, with "Source:" once: the API's line starts with it already. */
export const sourceText = (citation: string, source: (citation: string) => string) =>
  /^sources?:/i.test(citation) ? citation : source(citation);

/** Text for a file: a hyphen that does not break a line, narrow spaces and unseen letters become plain ones, since a
 *  reader's font may lack them and draw a block (owner report 2026-12-29). */
export const plainLetters = (text: string) =>
  text
    .replace(/[\u2010\u2011\u2012\u2212]/g, "-")
    .replace(/[\u2000-\u200a\u202f\u205f]/g, " ")
    .replace(/[\u200b-\u200f\u2060\ufeff\u00ad]/g, "");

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
