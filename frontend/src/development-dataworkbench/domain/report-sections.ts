// Pure TypeScript: no React, no strings (R-28, R-23).
//
// The structure of a report (owner request 2026-12-22): a report is a document, so sections of text stand around
// its widgets. The API offers the same sections (GET /config/report-sections) and writes them last, from the data
// of the report. The author picks them, orders them and adds sections of their own. The list always holds the place
// of the widgets, FINDINGS, which cannot be taken out.

import type { WidgetModel } from "./widget";

export const REPORT_SECTION_IDS = ["contents", "introduction", "overview", "comparison", "conclusion", "sources"] as const;
export type ReportSectionId = (typeof REPORT_SECTION_IDS)[number];

/** The place of the widgets among the sections. */
export const FINDINGS = "findings";
/** The ID of a section the author named starts with this. */
const OWN = "own-";
/** The most sections the API takes, the place of the widgets included. */
export const MAX_SECTIONS = 16;
export const SECTION_TITLE_MAX = 120;
export const SECTION_ABOUT_MAX = 500;

export interface ReportSection {
  id: string;
  /** Left out: the section's usual title. One of the author's own always has a title. */
  title?: string;
  /** What the section should cover, in the author's words. */
  about?: string;
}

/** The usual order of a report. */
const ORDER: readonly string[] = ["contents", "introduction", "overview", FINDINGS, "comparison", "conclusion", "sources"];

export const isOwnSection = (id: string) => id.startsWith(OWN);
export const isReportSectionId = (id: string): id is ReportSectionId => (REPORT_SECTION_IDS as readonly string[]).includes(id);

/** The sections chosen already. One economy has nothing to be compared with. PROPOSED (R-35). */
export function suggestedSections(economies: number): ReportSection[] {
  return ORDER.filter((id) => id !== "sources" && (id !== "comparison" || economies > 1)).map((id) => ({ id }));
}

/** True when the report has sections besides its widgets. */
export const hasSections = (sections: readonly ReportSection[]) => sections.some(({ id }) => id !== FINDINGS);

/** The sections before the widgets and those after them. */
export function aroundFindings(sections: readonly ReportSection[]): { before: ReportSection[]; after: ReportSection[] } {
  const at = sections.findIndex(({ id }) => id === FINDINGS);
  return { before: sections.slice(0, Math.max(at, 0)), after: sections.slice(at + 1) };
}

/** Adds a section at its usual place. One of the author's own goes after the widgets, before the closing sections. */
export function withSection(sections: readonly ReportSection[], section: ReportSection): ReportSection[] {
  const rank = isOwnSection(section.id) ? ORDER.indexOf("conclusion") - 0.5 : ORDER.indexOf(section.id);
  const at = sections.findIndex(({ id }) => ORDER.indexOf(id) > rank);
  return sections.toSpliced(at < 0 ? sections.length : at, 0, section);
}

export function withoutSection(sections: readonly ReportSection[], id: string): ReportSection[] {
  return id === FINDINGS ? [...sections] : sections.filter((section) => section.id !== id);
}

/** Moves a section one place. The first and the last stay where they are. */
export function movedSection(sections: readonly ReportSection[], id: string, direction: "up" | "down"): ReportSection[] {
  const from = sections.findIndex((section) => section.id === id);
  const to = from + (direction === "up" ? -1 : 1);
  if (from < 0 || to < 0 || to >= sections.length) return [...sections];
  return sections.toSpliced(from, 1).toSpliced(to, 0, sections[from]);
}

/** An ID for a section of the author's own that no other section has. */
export function ownSectionId(sections: readonly ReportSection[]): string {
  const taken = sections.flatMap(({ id }) => (isOwnSection(id) ? [Number(id.slice(OWN.length)) || 0] : []));
  return `${OWN}${Math.max(0, ...taken) + 1}`;
}

/** The section of the report a widget is, or null for any other widget. */
export function sectionOf(widget: Pick<WidgetModel, "content">) {
  return "api" in widget.content ? (widget.content.api.section ?? null) : null;
}

/** The sections of the report on the canvas, in order, with the place of its widgets. Null when it has none. */
export function sectionsOf(widgets: readonly WidgetModel[], usualTitle: (id: string) => string | undefined): ReportSection[] | null {
  const out: ReportSection[] = [];
  for (const widget of widgets) {
    const section = sectionOf(widget);
    if (!section) {
      if (!out.some(({ id }) => id === FINDINGS)) out.push({ id: FINDINGS });
      continue;
    }
    const title = widget.title.trim() || section.title;
    out.push({ id: section.id, ...(title === usualTitle(section.id) ? {} : { title }), ...(section.about ? { about: section.about } : {}) });
  }
  return hasSections(out) ? out : null;
}

/** True when the widgets on show are not the ones the sections were written about. */
export function sectionsAreOlder(widgets: readonly WidgetModel[]): boolean {
  const shown = widgets.filter((widget) => !widget.hidden && !sectionOf(widget)).map(({ id }) => id);
  return widgets.some((widget) => {
    const from = sectionOf(widget)?.from;
    return from ? from.length !== shown.length || from.some((id) => !shown.includes(id)) : false;
  });
}

export interface ContentsEntry {
  title: string;
  /** 1-based, as the pages are numbered. */
  page: number;
}

/**
 * The table of contents: each section, and each page of widgets by its title, once where several in a row share one.
 * `pageOf` gives the page a widget is on, and `titleOf` the title of the report page that holds it.
 */
export function contentsOf(widgets: readonly WidgetModel[], pageOf: (id: string) => number | null, titleOf: (id: string) => string): ContentsEntry[] {
  const out: ContentsEntry[] = [];
  let last: string | null = null;
  for (const widget of widgets) {
    const page = pageOf(widget.id);
    const section = sectionOf(widget);
    if (widget.hidden || page === null || section?.id === "contents") continue;
    const title = section ? widget.title : titleOf(widget.id);
    if (section || title !== last) out.push({ title, page });
    last = section ? null : title;
  }
  return out;
}
