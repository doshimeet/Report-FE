import type { WidgetModel } from "./widget";

export const STUDIO_KINDS = [
  "image", "video", "audio", "value", "manual-table", "manual-chart", "shape", "icon", "line-rule",
  "connector", "container", "page-break", "contents", "footnote", "sources", "filter", "link", "view-switcher",
] as const;
export type StudioKind = (typeof STUDIO_KINDS)[number];

export interface StudioContent {
  kind: StudioKind;
  body?: string;
  label?: string;
  caption?: string;
  credit?: string;
  url?: string;
  image?: string;
  color?: string;
  background?: string | null;
  align?: "left" | "center" | "right";
  fit?: "contain" | "cover";
  variant?: "rectangle" | "ellipse" | "diamond" | "star" | "circle" | "square" | "check" | "arrow" | "bar" | "line" | "area" | "triangle";
  layout?: "stack" | "row" | "columns" | "grid" | "layered";
  columns?: number;
  first_column?: number;
  gap?: number;
  padding?: number;
  font_size?: number;
  stroke?: number;
  targets?: string[];
  offsets?: Record<string, [number, number]>;
  selection?: string;
  field?: "economy" | "period";
}

export function isStudioKind(kind: string): kind is StudioKind {
  return (STUDIO_KINDS as readonly string[]).includes(kind);
}

export function studioOf(widget: WidgetModel): StudioContent | undefined {
  if ("api" in widget.content && widget.content.api.type === "studio") {
    return widget.content.api.content as StudioContent | undefined;
  }
  return undefined;
}

export function isGroup(content: StudioContent | undefined) {
  return content?.kind === "container" || content?.kind === "view-switcher";
}

export function groupedIds(widgets: readonly WidgetModel[]) {
  return new Set(widgets.flatMap((widget) => {
    const content = studioOf(widget);
    return !widget.hidden && isGroup(content) ? content?.targets ?? [] : [];
  }));
}

/** Sections with no explicit height grow and shrink with their visible children. */
export function sizeSections(widgets: WidgetModel[], maxHeight: number): WidgetModel[] {
  const byId = new Map(widgets.map((widget) => [widget.id, widget]));
  return widgets.map((widget) => {
    const content = studioOf(widget);
    if (content?.kind !== "container" || widget.height !== undefined) return widget;
    const children = (content.targets ?? []).flatMap((id) => {
      const child = byId.get(id);
      return child && !child.hidden ? [child] : [];
    });
    if (!children.length) return { ...widget, height: 240 };
    const tracks = content.layout === "row" ? children.length : content.layout === "columns" || content.layout === "grid" ? content.columns ?? 2 : 1;
    const heights = children.map((child) => child.height ?? (child.content.kind === "chart" ? 270 : 155));
    const gap = content.gap ?? 12;
    const rows: number[] = [];
    let occupied = 0;
    let height = 0;
    children.forEach((child, index) => {
      const span = content.layout === "grid" && child.size === "full" ? tracks : 1;
      if (occupied + span > tracks) { rows.push(height); occupied = 0; height = 0; }
      height = Math.max(height, heights[index]);
      occupied += span;
    });
    if (occupied) rows.push(height);
    const body = content.layout === "layered" ? Math.max(...heights.map((height, index) => height + (content.offsets?.[children[index].id]?.[1] ?? index * 10)))
      : rows.reduce((total, height) => total + height, 0) + gap * (rows.length - 1);
    return { ...widget, height: Math.min(maxHeight, 784, Math.max(240, body + 2 * (content.padding ?? 12) + 74)) };
  });
}

export function applyPageBreaks(widgets: WidgetModel[], showMarkers = false): WidgetModel[] {
  const result: WidgetModel[] = [];
  let newPage = false;
  for (const widget of widgets) {
    if (studioOf(widget)?.kind === "page-break") {
      if (showMarkers) result.push(widget);
      if (!widget.hidden) newPage = true;
    } else {
      result.push(newPage ? { ...widget, pageBreakBefore: true } : widget);
      newPage = false;
    }
  }
  return result;
}

export function tableRows(body = ""): string[][] {
  const rows = body.split(/\r?\n/).filter((line) => line.trim()).map((line) => line.split("\t").slice(0, 12));
  const columns = Math.max(0, ...rows.map((row) => row.length));
  return rows.slice(0, 200).map((row) => Array.from({ length: columns }, (_, index) => row[index]?.trim() ?? ""));
}

export function safeLink(value: string | undefined): string | undefined {
  try {
    const url = new URL(value ?? "");
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url.href : undefined;
  } catch {
    return undefined;
  }
}
