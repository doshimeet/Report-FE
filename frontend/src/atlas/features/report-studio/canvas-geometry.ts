import type { CanvasAppearance, CanvasBox, DocumentLayout, LayoutGroup, LayoutPage, LayoutSection, Placement } from "@/atlas/services/report-document";

import { groupDefault, locate, nodeId, type Destination, type DragItem, type InsertKind } from "./layout";

export const CANVAS_PAD = 20;
const GAP = 14;
const LIMIT = 100000;
const SIZE_LIMIT = 12000;
const DEFAULT_WIDTH = 720;

export type Point = Pick<CanvasBox, "x" | "y">;
export type CanvasItem = {
  id: string;
  type: "section" | "group" | "widget";
  title: string;
  box: CanvasBox;
  parent: string | null;
  section: LayoutSection;
  group?: LayoutGroup;
  placement?: Placement;
  appearance?: CanvasAppearance | null;
};
export type CanvasTarget = Destination & { world?: Point; box?: CanvasBox };

export function clampBox(box: CanvasBox): CanvasBox {
  const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(value)));
  return { x: clamp(box.x, -LIMIT, LIMIT), y: clamp(box.y, -LIMIT, LIMIT),
    width: clamp(box.width, 48, SIZE_LIMIT), height: clamp(box.height, 32, SIZE_LIMIT) };
}

const absolute = (box: CanvasBox, origin: Point): CanvasBox => ({ ...box, x: box.x + origin.x, y: box.y + origin.y });
const relative = (box: CanvasBox, origin: Point): CanvasBox => clampBox({ ...box, x: box.x - origin.x, y: box.y - origin.y });

function arranged(group: LayoutGroup, width: number): CanvasBox[] {
  let x = 0, y = 0, row = 0;
  return group.widgets.map((widget) => {
    const prior = widget.box;
    const span = Math.floor((width + GAP) * widget.width / 12) - GAP;
    if (group.layout === "free") return prior ?? {
      x: Math.floor(widget.x * width / 12), y: widget.y, width: Math.max(48, span), height: widget.height,
    };
    const w = group.layout === "stack" ? width : Math.min(width, Math.max(48, prior?.width ?? span));
    const height = prior?.height ?? widget.height;
    if (x && x + w > width) {
      x = 0; y += row + GAP; row = 0;
    }
    const box = { x, y, width: w, height };
    x += w + GAP;
    row = Math.max(row, height);
    return box;
  });
}

function groupGeometry(group: LayoutGroup, frame: CanvasBox) {
  const widgetBoxes = arranged(group, frame.width);
  return {
    box: clampBox({ ...frame,
      width: Math.max(frame.width, ...widgetBoxes.map((box) => box.x + box.width)),
      height: Math.max(frame.height, ...widgetBoxes.map((box) => box.y + box.height)),
    }),
    widgetBoxes,
  };
}

export function canvasItems(doc: DocumentLayout): CanvasItem[] {
  const items: CanvasItem[] = [];
  let nextY = 40;
  for (const page of doc.pages) {
    for (const section of page.sections) {
      if (section.hidden) continue;
      const base = section.box ?? { x: 40, y: nextY, width: DEFAULT_WIDTH, height: 162 };
      const pad = section.loose ? 0 : section.appearance?.padding ?? CANVAS_PAD;
      let nextGroupY = pad;
      const groups = section.groups.map((group) => {
        const frame = group.box ?? { x: pad, y: nextGroupY, width: Math.max(48, base.width - 2 * pad), height: 40 };
        const measured = groupGeometry(group, frame);
        nextGroupY = measured.box.y + measured.box.height + GAP;
        return { group, ...measured };
      });
      const sectionBox = section.auto_fit === false ? base : clampBox({
        ...base,
        width: Math.max(base.width, ...groups.map(({ box }) => box.x + box.width + pad)),
        height: Math.max(base.height, ...groups.map(({ box }) => box.y + box.height + pad)),
      });
      nextY = Math.max(nextY, sectionBox.y + sectionBox.height + 42);
      if (!section.loose) items.push({ id: section.id, type: "section", title: section.title, box: sectionBox, parent: null, section,
        appearance: section.appearance });
      for (const { group, box, widgetBoxes } of groups) {
        const groupBox = absolute(box, sectionBox);
        if (!section.loose) items.push({ id: group.id, type: "group", title: group.title, box: groupBox, parent: section.id, section, group });
        group.widgets.forEach((placement, index) => {
          items.push({ id: placement.id, type: "widget", title: "", box: absolute(widgetBoxes[index], groupBox),
            parent: section.loose ? null : group.id, section, group, placement, appearance: placement.appearance });
        });
      }
    }
  }
  return items;
}

/** Preserve the initial coordinates of older reports when the first editing action takes place. */
export function materializeCanvas(doc: DocumentLayout) {
  const legacy = new Set(doc.pages.flatMap(({ sections }) => sections.filter(({ box }) => !box).map(({ id }) => id)));
  for (const item of canvasItems(doc)) {
    if (item.type === "section") item.section.box ??= item.box;
    if (item.type === "group" && item.group && item.section.box) {
      item.group.box ??= relative(item.box, item.section.box);
    }
    if (item.type === "widget" && item.placement && item.group) {
      const origin = absolute(item.group.box ?? { x: 0, y: 0 }, item.section.box ?? { x: 0, y: 0 });
      item.placement.box ??= relative(item.box, origin);
    }
  }
  for (const page of doc.pages) {
    for (const section of page.sections) {
      if (legacy.has(section.id)) section.groups.forEach((group) => { group.layout = "free"; });
    }
  }
}

export function nextCanvasPosition(doc: DocumentLayout): Point {
  const items = canvasItems(doc).filter(({ parent }) => !parent);
  return { x: items[0]?.box.x ?? 40, y: Math.max(0, ...items.map(({ box }) => box.y + box.height)) + 42 };
}

export function insertBox(kind: InsertKind, point: Point): CanvasBox {
  const sizes = {
    section: [540, 235], group: [240, 110], narrative: [380, 145], heading: [380, 96],
    divider: [380, 40], chart: [400, 300], table: [400, 280], kpi: [280, 155],
  };
  const [width, height] = sizes[kind];
  return { ...point, width, height };
}

export function looseSection(item: Placement, box: CanvasBox): LayoutSection {
  item.box = { ...box, x: 0, y: 0 };
  return { id: nodeId("wid"), title: "Canvas widget", loose: true, box: clampBox(box),
    groups: [{ ...groupDefault(), layout: "free", box: { ...item.box }, widgets: [item] }] };
}

function contains(box: CanvasBox, point: Point, allowance = 0) {
  return point.x >= box.x - allowance && point.y >= box.y - allowance &&
    point.x <= box.x + box.width + allowance && point.y <= box.y + box.height + allowance;
}

export function dropTarget(doc: DocumentLayout, items: CanvasItem[], item: DragItem, point: Point, box: CanvasBox): CanvasTarget {
  const source = item.kind === "move" ? locate(doc, item.id) : undefined;
  if (source?.type === "section") return { parent: source.page.id, world: point, box };
  if (item.kind === "insert" && item.type === "section") return { parent: "canvas", world: point, box };
  const candidates = items.filter((item) => item.type === "section" && contains(item.box, point, 38));
  const section = candidates.findLast((item) => contains(item.box, point)) ?? candidates.at(-1);
  if (source?.type === "group") return { parent: section?.id ?? "canvas", world: point, box };
  if (item.kind === "insert" && item.type === "group") return { parent: section?.id ?? "canvas", world: point, box };
  if (!section) return { parent: "canvas", world: point, box };
  const candidatesInSection = items.filter((item) => item.type === "group" && item.parent === section.id);
  const group = candidatesInSection.findLast((item) => contains(item.box, point, 16));
  if (!group?.group || group.group.layout === "free") {
    return { parent: group?.id ?? section.id, world: point, box };
  }
  const children = items.filter((item) => item.parent === group.id && item.id !== source?.node.id);
  const before = children.find((item) => point.y < item.box.y + item.box.height / 2 ||
    (group.group?.layout === "columns" && point.y < item.box.y + item.box.height && point.x < item.box.x + item.box.width / 2));
  return { parent: group.id, world: point, box, before: before?.id };
}

export function insertCanvasWidget(doc: DocumentLayout, page: LayoutPage, placement: Placement, target?: CanvasTarget) {
  const fallback = nextCanvasPosition(doc);
  const box = clampBox(target?.box ?? { ...fallback, width: placement.width <= 6 ? 340 : 440, height: placement.height });
  const targetNode = locate(doc, target?.parent ?? null);
  if (targetNode?.type !== "group" && targetNode?.type !== "section") {
    page.sections.push(looseSection(placement, box));
    return;
  }
  const geometry = canvasItems(doc);
  let group: LayoutGroup;
  if (targetNode.type === "section") {
    const section = geometry.find(({ id }) => id === targetNode.node.id)?.box ?? targetNode.node.box!;
    const p = relative(box, section);
    group = { ...groupDefault(undefined, `Group ${targetNode.node.groups.length + 1}`), layout: "free",
      box: { ...p, x: Math.max(0, p.x), y: Math.max(0, p.y) } };
    targetNode.node.groups.push(group);
  } else group = targetNode.node;
  const section = targetNode.section.box!;
  const origin = absolute(group.box ?? { x: CANVAS_PAD, y: CANVAS_PAD }, section);
  if (group.layout === "free") {
    const pos = target?.world ? relative(box, origin) : { ...box, x: 0, y: Math.max(0, ...group.widgets.map(({ box }) => box ? box.y + box.height + GAP : 0)) };
    placement.box = { ...pos, x: Math.max(0, pos.x), y: Math.max(0, pos.y) };
  } else placement.box = { ...box, x: 0, y: 0, width: Math.min(box.width, group.box?.width ?? box.width) };
  const before = group.widgets.findIndex(({ id }) => id === target?.before);
  group.widgets.splice(before < 0 ? group.widgets.length : before, 0, placement);
}

export function commitCanvasMove(doc: DocumentLayout, id: string, target: CanvasTarget) {
  const source = locate(doc, id);
  const box = target.box;
  if (!source || !box) return;
  if (source.type === "section") {
    source.section.box = clampBox(box);
    return;
  }
  if (source.type === "group") {
    const destination = locate(doc, target.parent);
    const section: LayoutSection = destination?.type === "section" ? destination.section : target.parent === "canvas" ? {
      id: nodeId("wid"), title: source.group.title,
      box: clampBox({ x: box.x - CANVAS_PAD, y: box.y - CANVAS_PAD, width: box.width + CANVAS_PAD * 2, height: box.height + CANVAS_PAD * 2 }),
      groups: [],
    } : source.section;
    const origin = section.box ?? box;
    const p = relative(box, origin);
    source.group.box = { ...p, x: Math.max(0, p.x), y: Math.max(0, p.y) };
    if (section !== source.section) {
      source.section.groups = source.section.groups.filter((group) => group.id !== id);
      if (!source.section.groups.length) source.section.groups.push(groupDefault());
      section.groups.push(source.group);
      if (target.parent === "canvas") source.page.sections.push(section);
    }
    return;
  }
  if (source.type !== "widget") return;
  const destination = locate(doc, target.parent);
  if (source.section.loose && target.parent === "canvas") {
    source.section.box = clampBox(box);
    return;
  }
  if (destination?.type === "group" && destination.group === source.group && destination.group.layout === "free") {
    const origin = absolute(source.group.box ?? { x: CANVAS_PAD, y: CANVAS_PAD }, source.section.box ?? box);
    const p = relative(box, origin);
    source.node.box = { ...p, x: Math.max(0, p.x), y: Math.max(0, p.y) };
    return;
  }
  source.group.widgets = source.group.widgets.filter((widget) => widget.id !== id);
  if (source.section.loose) source.page.sections = source.page.sections.filter((section) => section.id !== source.section.id);
  insertCanvasWidget(doc, source.page, source.node, target);
}

export function resizeCanvasItem(doc: DocumentLayout, id: string, patch: Partial<CanvasBox>) {
  const found = locate(doc, id);
  const current = canvasItems(doc).find((item) => item.id === id);
  if (!found || !current || found.type === "page") return;
  const box = clampBox({ ...current.box, ...patch });
  if (found.type === "section") {
    const prior = found.section.box ?? current.box;
    const inset = found.section.appearance?.padding ?? CANVAS_PAD;
    if (patch.width !== undefined) {
      for (const group of found.section.groups) {
        if (group.box && group.layout !== "free" && group.box.width + group.box.x + inset >= prior.width - 1) {
          group.box.width = Math.max(48, box.width - group.box.x - inset);
        }
      }
    }
    found.section.box = box;
  }
  else if (found.type === "group") found.group.box = relative(box, found.section.box ?? current.box);
  else if (found.section.loose) {
    found.section.box = box;
    found.group.box = { ...box, x: 0, y: 0 };
    found.node.box = { ...box, x: 0, y: 0 };
  } else {
    const origin = absolute(found.group.box ?? { x: CANVAS_PAD, y: CANVAS_PAD }, found.section.box ?? current.box);
    found.node.box = relative(box, origin);
  }
}
