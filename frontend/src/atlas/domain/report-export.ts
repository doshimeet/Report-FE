// The report as an export reads it (owner request 2026-12-10, overrides R-36 "Export is PDF only"):
// PDF, Word and PowerPoint share one structure, built here from the print layout. Word and PDF:
// a cover page, a contents page, then the report pages with a header and a footer. PowerPoint: a
// title slide, a contents slide, then one slide per widget. Pure (R-28): no React, no DOM.
//
// Page numbers count the cover as page 1 and the contents as page 2, so the PDF footer, the PDF
// contents and Word's page field all agree on the same numbers.

import type { LayoutResult } from "./layout";
import { REPORT_TYPES, type RequestFields } from "./request";
import type { WidgetModel } from "./widget";
import { studioOf, type StudioContent } from "./studio-widget";
import type { TextContent } from "@/atlas/services";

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
  evidenceLinks?: { label: string; url: string }[];
  studio?: StudioContent;
  children?: ExportItem[];
  text?: string;
  textBlocks?: { type: TextContent["blocks"][number]["type"]; text: string }[];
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
  /** Left of the header on every report page. */
  brand: string;
  /** Pages counted with the cover and contents. */
  totalPages: number;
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
  allWidgets = widgets,
}: {
  /** The visible widgets only (R-11). */
  widgets: WidgetModel[];
  /** The multi-page layout of those widgets, the same one the PDF prints. */
  layout: LayoutResult;
  request: RequestFields;
  versionNumber: number | null;
  date: string;
  labels: ExportLabels;
  allWidgets?: WidgetModel[];
}): ExportDocument {
  const byId = new Map(widgets.map((w) => [w.id, w]));
  const available = new Map(allWidgets.filter((widget) => !widget.hidden).map((widget) => [widget.id, widget]));
  function item(w: WidgetModel, child = false): ExportItem {
    const studio = studioOf(w);
    const api = "api" in w.content ? w.content.api : null;
    const textBlocks = api?.type === "narrative" && api.content
      ? (api.content as TextContent).blocks.map((block) => ({ type: block.type,
        text: block.children.map((part) => "text" in part ? part.text : part.display + (part.verified ? "" : "*")).join("") }))
      : undefined;
    const children = !child && (studio?.kind === "container" || studio?.kind === "view-switcher")
      ? (studio.targets ?? []).flatMap((id) => {
        const widget = available.get(id);
        return widget && widget.id !== w.id ? [item(widget, true)] : [];
      }) : undefined;
    return { id: w.id, title: w.title.trim() || labels.untitledWidget, description: w.description.trim(),
      citation: w.citation.trim(), isSample: w.isSample, studio, children,
      text: textBlocks?.map((block) => block.text).join("\n\n"), textBlocks };
  }
  const pages: ExportPage[] = layout.pages.map((page) => ({
    number: page.index + 1 + FRONT_PAGES,
    items: page.widgetIds.flatMap((id) => {
      const w = byId.get(id);
      return w ? [item(w)] : [];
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
    pages,
    hasSample: widgets.some((w) => w.isSample),
  };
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
