import type { ApiReport, ApiWidget } from "@/atlas/services/types";
import type { CanvasAppearance, DocumentLayout, LayoutGroup, LayoutPage, LayoutSection, Placement } from "@/atlas/services/report-document";
import type { GraphicInsert } from "./report-graphics";

export type WidgetType = "narrative" | "chart" | "table" | "kpi";
export type InsertKind = WidgetType | GraphicInsert | "heading" | "divider" | "page" | "section" | "group";
export type NodeType = "page" | "section" | "group" | "widget";
export type DragItem = { kind: "insert"; type: InsertKind } | { kind: "move"; id: string; level: NodeType };
export type Destination = { parent: string; before?: string; x?: number; y?: number };
export type Located =
  | { type: "page"; node: LayoutPage; page: LayoutPage }
  | { type: "section"; node: LayoutSection; page: LayoutPage; section: LayoutSection }
  | { type: "group"; node: LayoutGroup; page: LayoutPage; section: LayoutSection; group: LayoutGroup }
  | { type: "widget"; node: Placement; page: LayoutPage; section: LayoutSection; group: LayoutGroup };

export const widgetNames = {
  narrative: "Text", chart: "Chart", table: "Table", kpi: "Key figure", studio: "Element",
};

export function usesSeparateText(widget?: ApiWidget): widget is ApiWidget & { type: "chart" | "kpi" | "table" } {
  return widget?.type === "chart" || widget?.type === "kpi" || widget?.type === "table";
}

export function appearanceStyle(appearance?: CanvasAppearance | null) {
  const width = appearance?.border_width ?? (appearance?.border ? 1 : undefined);
  return {
    backgroundColor: appearance?.fill ?? undefined,
    border: width === 0 ? "none" : width !== undefined
      ? `${width}px ${appearance?.border_style ?? "solid"} ${appearance?.border ?? "#d1deea"}` : undefined,
    borderRadius: appearance?.border_radius ?? undefined,
  };
}

export const nodeId = (prefix: string) => `${prefix}_${crypto.randomUUID().replaceAll("-", "").slice(0, 24)}`;
export const groupDefault = (id = nodeId("grp"), title = "Group 1"): LayoutGroup => ({ id, title, layout: "stack", widgets: [] });
export const sectionDefault = (title = "New section"): LayoutSection => ({ id: nodeId("wid"), title, groups: [groupDefault()] });

export function initialPlacement(id: string, type: ApiWidget["type"], width = 12): Placement {
  return { id, x: 0, y: 0, width, height: type === "chart" || type === "table" ? 290 : 168 };
}

export function layoutOf(report: ApiReport): DocumentLayout {
  return {
    title: report.title,
    outputLayout: report.intake.output_layout ?? "canvas",
    pages: report.pages.map(({ id, title, sections, widgets, columns, frame }) => ({
      id, title, frame,
      sections: sections ?? (widgets.length ? [{
        id: `wid_${id}_main`, title, groups: [{
          id: `grp_${id}_main`, title: "Group 1", layout: columns > 1 ? "columns" : "stack",
          widgets: widgets.filter((widget) => !(widget.type === "studio" && widget.content &&
            "kind" in widget.content && widget.content.kind === "container")).map((widget, index) => ({
              ...initialPlacement(widget.id, widget.type, { third: 4, half: 6, full: 12 }[widget.width]), y: index * 240,
            })),
        }],
      }] : []),
    })),
  };
}

export function locate(doc: DocumentLayout, id: string | null): Located | undefined {
  if (!id) return;
  for (const page of doc.pages) {
    if (page.id === id) return { type: "page", node: page, page };
    for (const section of page.sections) {
      if (section.id === id) return { type: "section", node: section, section, page };
      for (const group of section.groups) {
        if (group.id === id) return { type: "group", node: group, group, section, page };
        const widget = group.widgets.find((item) => item.id === id);
        if (widget) return { type: "widget", node: widget, group, section, page };
      }
    }
  }
}

export function activeGroup(page?: LayoutPage, selected?: Located): LayoutGroup | undefined {
  if (!page) return;
  if (selected?.page.id === page.id && "group" in selected) return selected.group;
  if (selected?.page.id === page.id && "section" in selected) return selected.section.groups[0];
  return page.sections[0]?.groups[0];
}

function place<T extends { id: string }>(list: T[], item: T, before?: string) {
  const index = before ? list.findIndex(({ id }) => id === before) : -1;
  list.splice(index < 0 ? list.length : index, 0, item);
}

function remove<T extends { id: string }>(list: T[], id: string) {
  const index = list.findIndex((item) => item.id === id);
  if (index >= 0) list.splice(index, 1);
}

export function placeWidget(group: LayoutGroup, item: Placement, target: Destination) {
  if (group.layout === "free") {
    item.x = Math.min(12 - item.width, target.x ?? 0);
    item.y = target.y ?? Math.min(12000, Math.max(0, ...group.widgets.map((widget) => widget.y + widget.height + 12)));
  }
  place(group.widgets, item, target.before);
}

export function moveItem(doc: DocumentLayout, id: string, target: Destination) {
  const from = locate(doc, id);
  const to = locate(doc, target.parent);
  if (!from || id === target.before) return;
  if (from.type === "page" && target.parent === "report") {
    remove(doc.pages, id);
    place(doc.pages, from.node, target.before);
  } else if (from.type === "section" && to?.type === "page") {
    remove(from.page.sections, id);
    place(to.node.sections, from.node, target.before);
  } else if (from.type === "group" && to?.type === "section") {
    remove(from.section.groups, id);
    if (!from.section.groups.length && to.node !== from.section) from.section.groups.push(groupDefault());
    place(to.node.groups, from.node, target.before);
  } else if (from.type === "widget" && from.section.loose && to?.type === "page") {
    remove(from.page.sections, from.section.id);
    place(to.page.sections, from.section, target.before);
  } else if (from.type === "widget" && to?.type === "group") {
    if (from.group === to.group && to.group.layout === "free" && target.x !== undefined && target.y !== undefined) {
      from.node.x = Math.min(12 - from.node.width, target.x);
      from.node.y = target.y;
      return;
    }
    remove(from.group.widgets, id);
    placeWidget(to.node, from.node, target);
  }
}

export function relativeMove(doc: DocumentLayout, id: string, direction: -1 | 1, cross: boolean): Destination | undefined {
  const found = locate(doc, id);
  if (!found) return;
  if (found.type === "widget" && found.section.loose && !cross) return relativeMove(doc, found.section.id, direction, false);
  const siblings = found.type === "page" ? doc.pages : found.type === "section" ? found.page.sections :
    found.type === "group" ? found.section.groups : found.group.widgets;
  const parent = found.type === "page" ? "report" : found.type === "section" ? found.page.id :
    found.type === "group" ? found.section.id : found.group.id;
  if (cross) {
    if (found.type === "page") return;
    const parents = found.type === "section" ? doc.pages : found.type === "group" ?
      doc.pages.flatMap((page) => page.sections) : doc.pages.flatMap((page) => page.sections.filter(({ loose }) => !loose).flatMap((section) => section.groups));
    const next = parents[parents.findIndex(({ id }) => id === parent) + direction];
    if (next) return { parent: next.id };
    return;
  }
  const index = siblings.findIndex((item) => item.id === id);
  if (!siblings[index + direction]) return;
  return {
    parent, before: siblings[index + (direction > 0 ? 2 : -1)]?.id,
    ...(found.type === "widget" ? { x: found.node.x, y: found.node.y } : {}),
  };
}
