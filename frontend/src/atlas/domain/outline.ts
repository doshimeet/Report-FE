// Pure TypeScript: no React in the domain layer (R-28).
//
// The outline mirrors the canvas as a list (R-17). It is built from the same widgets and the same
// layout the canvas draws, so the two cannot disagree. Hidden widgets are listed too (R-11): they
// stay selectable and can be shown again from here.

import type { LayoutResult } from "./layout";
import type { WidgetKind, WidgetModel } from "./widget";
import { groupedIds, isGroup, studioOf } from "./studio-widget";

export interface OutlineItem {
  id: string;
  /** The raw title. It may be empty: the view supplies the "untitled" text from the catalogue. */
  title: string;
  kind: WidgetKind;
  hidden: boolean;
  parent?: string;
  /** Overall reading position, 1-based. It is the draft array order, the same order that the
   *  report modes lay widgets out in. */
  position: number;
  /** Number of widgets in the outline. */
  total: number;
}

export interface OutlineGroup {
  /** Stable key. */
  id: string;
  /** 1-based page number in the report modes, `null` for the single flat freeform group. The view
   *  builds the heading text from it (catalogue, R-23). */
  pageNumber: number | null;
  items: OutlineItem[];
}

/** Groups to show: one flat group in freeform, one group per page in single and multi. */
export function buildOutline(
  widgets: WidgetModel[],
  layout: LayoutResult
): OutlineGroup[] {
  const total = widgets.length;
  const byId = new Map<string, OutlineItem>();
  const children = new Map<string, string[]>();
  widgets.forEach((widget, index) => {
    byId.set(widget.id, {
      id: widget.id,
      title: widget.title,
      kind: widget.content.kind,
      hidden: widget.hidden,
      position: index + 1,
      total,
    });
    const section = studioOf(widget);
    if (!widget.hidden && isGroup(section)) children.set(widget.id, section?.targets ?? []);
  });

  const entries = (id: string) => {
    const item = byId.get(id);
    if (!item) return [];
    return [item, ...(children.get(id) ?? []).flatMap((childId) => {
      const child = byId.get(childId);
      return child ? [{ ...child, parent: id }] : [];
    })];
  };

  if (layout.mode === "freeform") {
    const grouped = groupedIds(widgets);
    return [{ id: "all", pageNumber: null, items: widgets.flatMap(({ id }) => grouped.has(id) ? [] : entries(id)) }];
  }

  // Pages drawn only for empty slots (a placeholder spill) are not part of the report.
  return layout.pages.slice(0, Math.max(layout.pageCount, 1)).map((page) => ({
    id: page.id,
    pageNumber: page.index + 1,
    items: page.widgetIds.flatMap(entries),
  }));
}
