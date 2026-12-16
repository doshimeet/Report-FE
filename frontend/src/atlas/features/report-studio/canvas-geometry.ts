import type { CanvasAppearance, CanvasBox, DocumentLayout, LayoutGroup, LayoutPage, LayoutSection, Placement } from "@/atlas/services/report-document";

import { groupDefault, locate, nodeId, type Destination, type DragItem, type InsertKind } from "./layout";
import { graphics, isGraphicInsert } from "./report-graphics";

export const CANVAS_PAD = 20;
const GAP = 14;
const LIMIT = 100000;
const SIZE_LIMIT = 12000;
const DEFAULT_WIDTH = 720;
const PAGE_WIDTH = 794;
const PAGE_HEIGHT = 1123;
const PAGE_MARGIN = 32;
const PAGE_GAP = 48;

export type Point = Pick<CanvasBox, "x" | "y">;
export type CanvasItem = {
  id: string;
  type: "page" | "section" | "group" | "widget";
  title: string;
  box: CanvasBox;
  parent: string | null;
  page: LayoutPage;
  section?: LayoutSection;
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

export function isPageWidget(doc: DocumentLayout, page: LayoutPage) {
  return doc.outputLayout === "document" || !!page.frame;
}

export function canvasItems(doc: DocumentLayout): CanvasItem[] {
  const items: CanvasItem[] = [];
  let nextY = 40;
  for (const page of doc.pages) {
    const framed = isPageWidget(doc, page);
    const suppliedFrame = page.frame ?? insertBox("page", { x: 40, y: nextY });
    const frame = doc.outputLayout === "document" ? { ...suppliedFrame, x: 40, y: nextY } : suppliedFrame;
    let sectionY = framed ? PAGE_MARGIN : nextY;
    let extent = frame.height;
    let widest = frame.width;
    const pageIndex = items.length;
    for (const section of page.sections) {
      if (section.hidden) continue;
      const base = section.box ?? { x: framed ? PAGE_MARGIN : 40, y: sectionY,
        width: framed ? Math.max(48, frame.width - 2 * PAGE_MARGIN) : DEFAULT_WIDTH, height: 162 };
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
      sectionY = Math.max(sectionY, sectionBox.y + sectionBox.height + 24);
      extent = Math.max(extent, sectionBox.y + sectionBox.height + PAGE_MARGIN);
      widest = Math.max(widest, sectionBox.x + sectionBox.width + PAGE_MARGIN);
      const world = framed ? absolute(sectionBox, frame) : sectionBox;
      const pageParent = framed ? page.id : null;
      if (!section.loose) items.push({ id: section.id, type: "section", title: section.title, box: world,
        parent: pageParent, page, section, appearance: section.appearance });
      for (const { group, box, widgetBoxes } of groups) {
        const groupBox = absolute(box, world);
        if (!section.loose) items.push({ id: group.id, type: "group", title: group.title, box: groupBox,
          parent: section.id, page, section, group });
        group.widgets.forEach((placement, index) => {
          items.push({ id: placement.id, type: "widget", title: "", box: absolute(widgetBoxes[index], groupBox),
            parent: section.loose ? pageParent : group.id, page, section, group, placement, appearance: placement.appearance });
        });
      }
    }
    if (framed) {
      const box = clampBox({ ...frame, height: extent, width: widest });
      items.splice(pageIndex, 0, { id: page.id, type: "page", title: page.title, box, parent: null, page });
      nextY = Math.max(nextY, box.y + box.height + PAGE_GAP);
    } else nextY = Math.max(nextY, sectionY);
  }
  return items;
}

export function pageLocalBox(items: CanvasItem[], page: LayoutPage, world: CanvasBox) {
  const frame = items.find(({ id }) => id === page.id)?.box;
  return frame ? relative(world, frame) : clampBox(world);
}

function sectionWorldOrigin(items: CanvasItem[], page: LayoutPage, section: LayoutSection): Point {
  const own = items.find(({ id }) => id === section.id);
  if (own) return own.box;
  return absolute(section.box ?? { x: 0, y: 0, width: 48, height: 32 },
    items.find(({ id }) => id === page.id)?.box ?? { x: 0, y: 0 });
}

export function pageInsertionPoint(doc: DocumentLayout, page: LayoutPage): Point {
  const items = canvasItems(doc);
  const frame = items.find(({ id }) => id === page.id)?.box;
  if (!frame) return nextCanvasPosition(doc);
  const children = items.filter(({ parent }) => parent === page.id);
  return {
    x: frame.x + PAGE_MARGIN,
    y: Math.max(frame.y + PAGE_MARGIN, ...children.map(({ box }) => box.y + box.height + GAP)),
  };
}

/** Keep current positions when an older report first uses the open canvas. */
export function materializeCanvas(doc: DocumentLayout) {
  const legacy = new Set(doc.pages.flatMap(({ sections }) => sections.filter(({ box }) => !box).map(({ id }) => id)));
  const items = canvasItems(doc);
  for (const item of items) {
    if (item.type === "page") {
      item.page.frame ??= insertBox("page", item.box);
    } else if (item.section) {
      if (item.type === "section") item.section.box ??= pageLocalBox(items, item.page, item.box);
      const origin = sectionWorldOrigin(items, item.page, item.section);
      if (item.type === "group" && item.group) item.group.box ??= relative(item.box, origin);
      if (item.type === "widget" && item.placement && item.group) {
        item.placement.box ??= relative(item.box, absolute(item.group.box ?? {
          x: 0, y: 0, width: 48, height: 32,
        }, origin));
      }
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
  return { x: items[0]?.box.x ?? 40, y: Math.max(0, ...items.map(({ box }) => box.y + box.height)) + PAGE_GAP };
}

export function insertBox(kind: InsertKind, point: Point): CanvasBox {
  if (isGraphicInsert(kind)) return { ...point, width: graphics[kind].width, height: graphics[kind].height };
  const sizes = {
    page: [PAGE_WIDTH, PAGE_HEIGHT], section: [540, 235], group: [240, 110], narrative: [380, 145], heading: [380, 96],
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
  if (source?.type === "page" || item.kind === "insert" && item.type === "page") {
    return { parent: "report", world: point, box };
  }
  const pages = items.filter(({ type }) => type === "page");
  const hitPage = pages.findLast(({ box }) => contains(box, point));
  const page = hitPage ?? (doc.outputLayout === "document"
    ? pages.find(({ id }) => id === source?.page.id) ?? pages.find(({ box }) => point.y < box.y + box.height) ?? pages.at(-1)
    : undefined);
  const parent = page?.id ?? "canvas";
  if (source?.type === "section" || item.kind === "insert" && item.type === "section") return { parent, world: point, box };
  const candidates = items.filter((item) => item.type === "section" && (!page || item.page.id === page.id) && contains(item.box, point, 38));
  const section = candidates.findLast((item) => contains(item.box, point)) ?? candidates.at(-1);
  if (source?.type === "group" || item.kind === "insert" && item.type === "group") {
    return { parent: section?.id ?? parent, world: point, box };
  }
  if (!section) return { parent, world: point, box };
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

export function pageForDrop(doc: DocumentLayout, current: LayoutPage, target?: CanvasTarget) {
  const destination = locate(doc, target?.parent ?? null);
  if (destination) return destination.page;
  if (target?.parent !== "canvas" || doc.outputLayout === "document" || !current.frame) return current;
  const existing = doc.pages.find(({ frame }) => !frame);
  if (existing) return existing;
  const loose: LayoutPage = { id: nodeId("pg"), title: "Open canvas", sections: [] };
  doc.pages.push(loose);
  return loose;
}

function fitOnPage(items: CanvasItem[], page: LayoutPage, box: CanvasBox): CanvasBox {
  const frame = items.find(({ id }) => id === page.id)?.box;
  if (!frame) return box;
  const maxWidth = Math.max(48, frame.width - PAGE_MARGIN * 2);
  const width = Math.min(maxWidth, box.width);
  return clampBox({
    ...box, width,
    x: Math.max(frame.x + PAGE_MARGIN, Math.min(box.x, frame.x + frame.width - width - PAGE_MARGIN)),
    y: Math.max(frame.y + PAGE_MARGIN, box.y),
  });
}

export function sectionBoxForPage(items: CanvasItem[], page: LayoutPage, box: CanvasBox) {
  return pageLocalBox(items, page, fitOnPage(items, page, box));
}

export function insertCanvasWidget(doc: DocumentLayout, page: LayoutPage, placement: Placement, target?: CanvasTarget) {
  const fallback = pageInsertionPoint(doc, page);
  const box = clampBox(target?.box ?? { ...fallback, width: placement.width <= 6 ? 340 : 440, height: placement.height });
  const targetNode = locate(doc, target?.parent ?? null);
  const geometry = canvasItems(doc);
  if (targetNode?.type !== "group" && targetNode?.type !== "section") {
    const holder = pageForDrop(doc, page, target);
    holder.sections.push(looseSection(placement, sectionBoxForPage(geometry, holder, box)));
    return;
  }
  let group: LayoutGroup;
  if (targetNode.type === "section") {
    const section = geometry.find(({ id }) => id === targetNode.node.id)?.box ?? targetNode.node.box!;
    const p = relative(box, section);
    group = { ...groupDefault(undefined, `Group ${targetNode.node.groups.length + 1}`), layout: "free",
      box: { ...p, x: Math.max(0, p.x), y: Math.max(0, p.y) } };
    targetNode.node.groups.push(group);
  } else group = targetNode.node;
  const section = sectionWorldOrigin(geometry, targetNode.page, targetNode.section);
  const origin = absolute(group.box ?? { x: CANVAS_PAD, y: CANVAS_PAD, width: box.width, height: box.height }, section);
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
  const items = canvasItems(doc);
  if (source.type === "page") {
    source.page.frame = clampBox(box);
    return;
  }
  const destination = locate(doc, target.parent);
  if (source.type === "section") {
    const page = pageForDrop(doc, source.page, target);
    source.section.box = sectionBoxForPage(items, page, box);
    if (page !== source.page) {
      source.page.sections = source.page.sections.filter(({ id }) => id !== source.section.id);
      page.sections.push(source.section);
    }
    return;
  }
  if (source.type === "group") {
    const page = pageForDrop(doc, source.page, target);
    const newSection = destination?.type !== "section";
    const world = { x: box.x - CANVAS_PAD, y: box.y - CANVAS_PAD, width: box.width + CANVAS_PAD * 2, height: box.height + CANVAS_PAD * 2 };
    const section: LayoutSection = destination?.type === "section" ? destination.section : {
      id: nodeId("wid"), title: source.group.title, box: sectionBoxForPage(items, page, world), groups: [],
    };
    const origin = newSection ? fitOnPage(items, page, world) : sectionWorldOrigin(items, page, section);
    const p = relative(box, origin);
    source.group.box = { ...p, x: Math.max(0, p.x), y: Math.max(0, p.y) };
    if (section !== source.section) {
      source.section.groups = source.section.groups.filter((group) => group.id !== id);
      if (!source.section.groups.length) source.section.groups.push(groupDefault());
      section.groups.push(source.group);
      if (newSection) page.sections.push(section);
    }
    return;
  }
  const holder = pageForDrop(doc, source.page, target);
  if (source.section.loose && holder === source.page && (!destination || destination.type === "page")) {
    const local = sectionBoxForPage(items, holder, box);
    source.section.box = local;
    source.group.box = { ...local, x: 0, y: 0 };
    source.node.box = { ...local, x: 0, y: 0 };
    return;
  }
  if (destination?.type === "group" && destination.group === source.group && destination.group.layout === "free") {
    const origin = items.find(({ id }) => id === source.group.id)?.box ?? sectionWorldOrigin(items, source.page, source.section);
    const p = relative(box, origin);
    source.node.box = { ...p, x: Math.max(0, p.x), y: Math.max(0, p.y) };
    return;
  }
  source.group.widgets = source.group.widgets.filter((widget) => widget.id !== id);
  if (source.section.loose) source.page.sections = source.page.sections.filter((section) => section.id !== source.section.id);
  insertCanvasWidget(doc, holder, source.node, target);
}

export function resizeCanvasItem(doc: DocumentLayout, id: string, patch: Partial<CanvasBox>) {
  const found = locate(doc, id);
  const items = canvasItems(doc);
  const current = items.find((item) => item.id === id);
  if (!found || !current) return;
  const box = clampBox({ ...current.box, ...patch });
  if (found.type === "page") {
    found.page.frame = { ...box, x: doc.outputLayout === "document" ? (found.page.frame?.x ?? box.x) : box.x,
      y: doc.outputLayout === "document" ? (found.page.frame?.y ?? box.y) : box.y };
    return;
  }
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
    found.section.box = pageLocalBox(items, found.page, box);
  }
  else if (found.type === "group") found.group.box = relative(box, sectionWorldOrigin(items, found.page, found.section));
  else if (found.section.loose) {
    found.section.box = pageLocalBox(items, found.page, box);
    found.group.box = { ...box, x: 0, y: 0 };
    found.node.box = { ...box, x: 0, y: 0 };
  } else {
    const origin = items.find(({ id }) => id === found.group.id)?.box ?? sectionWorldOrigin(items, found.page, found.section);
    found.node.box = relative(box, origin);
  }
}
