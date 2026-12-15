import { expect, test } from "@playwright/test";

import {
  PAGE_PADDING,
  PAGE_HEADER_HEIGHT,
  computeLayout,
  pageContentHeight,
  resizeLimits,
  resizeReport,
  type LayoutResult,
  type ResizeEdge,
} from "@/development-dataworkbench/domain/layout";
import { PAGE_ARRANGEMENTS, applyArrangement, arrangementCount } from "@/development-dataworkbench/domain/page-layout";
import { reportCommandIn } from "@/development-dataworkbench/demo/chat-request";
import {
  MIN_WIDGET_HEIGHT,
  MIN_WIDGET_WIDTH,
  PAGE_WIDTH,
  WIDGET_GAP,
  WIDGET_HEIGHT,
  widgetHeight,
  widgetWidth,
  type WidgetModel,
  type WidgetSize,
} from "@/development-dataworkbench/domain/widget";

// The rules of the report's pages, checked on the layout itself: no browser is needed.

const widget = (id: string, size: WidgetSize = "half", more: Partial<WidgetModel> = {}): WidgetModel => ({
  id,
  position: { x: 0, y: 0 },
  size,
  title: id,
  description: "",
  citation: "",
  content: { kind: "bar", data: [] },
  isSample: true,
  hidden: false,
  ...more,
});
const widgets = (count: number, size?: WidgetSize) => Array.from({ length: count }, (_, i) => widget(`w${i + 1}`, size));
const lay = (list: WidgetModel[]) => computeLayout(list, "multi", { orientation: "portrait" });
const pagesOf = (layout: LayoutResult) => layout.pages.map((page) => page.widgetIds);
const find = (list: WidgetModel[], id: string) => list.find((w) => w.id === id)!;

/** Pulls an edge as the canvas does: no further than its limit. */
function pull(list: WidgetModel[], id: string, to: { width?: number; height?: number; edge?: ResizeEdge }) {
  const layout = lay(list);
  const edge = to.edge ?? "e";
  const limit = resizeLimits(list, layout, id, edge)!;
  const own = find(list, id);
  return resizeReport(list, layout, id, {
    width: Math.min(to.width ?? widgetWidth(own), limit.width),
    height: Math.min(to.height ?? widgetHeight(own), limit.height),
    edge,
  });
}

/** Every widget is inside its page, no two overlap, and none is smaller than allowed. */
function expectSound(list: WidgetModel[], note = "") {
  const layout = lay(list);
  const capacity = pageContentHeight("portrait");
  const faults: string[] = [];
  const placed = layout.pages.flatMap((page) =>
    page.widgetIds.map((id) => {
      const w = find(list, id);
      const left = layout.positions[id].x - page.origin.x - PAGE_PADDING;
      const top = layout.positions[id].y - page.origin.y - PAGE_PADDING - PAGE_HEADER_HEIGHT;
      return { id, page: page.index, left, top, right: left + widgetWidth(w), bottom: top + widgetHeight(w) };
    })
  );
  if (placed.map((p) => p.id).sort().join() !== list.map((w) => w.id).sort().join()) faults.push("a widget is missing");
  placed.forEach((p, index) => {
    if (p.left < -0.5 || p.right > PAGE_WIDTH + 0.5 || p.top < -0.5 || p.bottom > capacity + 0.5) faults.push(`${p.id} leaves its page`);
    if (p.right - p.left < MIN_WIDGET_WIDTH - 0.5 || p.bottom - p.top < MIN_WIDGET_HEIGHT - 0.5) faults.push(`${p.id} is too small`);
    for (const q of placed.slice(index + 1)) {
      if (q.page !== p.page) continue;
      if (p.right > q.left + 0.5 && q.right > p.left + 0.5 && p.bottom > q.top + 0.5 && q.bottom > p.top + 0.5) faults.push(`${p.id} covers ${q.id}`);
    }
  });
  expect(faults, note).toEqual([]);
}

test("L01 a page is filled before the next one starts", () => {
  expect(pagesOf(lay(widgets(8)))).toEqual([["w1", "w2", "w3", "w4", "w5", "w6"], ["w7", "w8"]]);
});

for (const arrangement of PAGE_ARRANGEMENTS) {
  test(`L02 ${arrangement.id} puts ${arrangementCount(arrangement)} widgets of its size on each page`, () => {
    const count = arrangementCount(arrangement);
    const list = applyArrangement(widgets(2 * count + 1), arrangement);
    expect(pagesOf(lay(list)).map((ids) => ids.length)).toEqual([count, count, 1]);
    expect(list.every((w) => w.size === arrangement.size)).toBe(true);
    expectSound(list);
  });
}

test("L03 a wider widget makes the one beside it narrower", () => {
  const after = pull(widgets(4), "w1", { width: 560 });
  expect(widgetWidth(find(after, "w1"))).toBe(560);
  expect(widgetWidth(find(after, "w2"))).toBe(PAGE_WIDTH - 560 - WIDGET_GAP);
  expect([widgetWidth(find(after, "w3")), widgetWidth(find(after, "w4"))]).toEqual([468, 468]);
  expectSound(after);
});

test("L04 a narrower widget gives its width to the rest of the row", () => {
  const after = pull(widgets(3, "third"), "w1", { width: MIN_WIDGET_WIDTH });
  expectSound(after);
  const wider = pull(after, "w1", { width: 336 });
  expect(widgetWidth(find(wider, "w1"))).toBe(336);
  expectSound(wider);
});

test("L05 the left edge resizes the widget before it, and the right edge stays", () => {
  const list = widgets(2);
  const after = pull(list, "w2", { width: 560, edge: "w" });
  expect(widgetWidth(find(after, "w2"))).toBe(560);
  expect(widgetWidth(find(after, "w1"))).toBe(PAGE_WIDTH - 560 - WIDGET_GAP);
  // There is nothing to pull against at the start of a row.
  expect(resizeLimits(list, lay(list), "w1", "w")).toBeNull();
});

test("L06 a taller widget takes its row with it and lowers the rows below", () => {
  const after = pull(widgets(6), "w1", { height: 500 });
  expect(widgetHeight(find(after, "w2"))).toBe(500);
  expect(widgetHeight(find(after, "w3"))).toBeLessThan(WIDGET_HEIGHT);
  expect(pagesOf(lay(after))).toEqual([["w1", "w2", "w3", "w4", "w5", "w6"]]);
  expectSound(after);
});

test("L07 resizing stops at the edges of the page", () => {
  const list = widgets(6);
  const layout = lay(list);
  // The second of two halves reaches the right edge already.
  expect(resizeLimits(list, layout, "w2", "e")!.width).toBe(468);
  // A widget on the last row reaches the bottom already.
  expect(resizeLimits(list, layout, "w6", "e")!.height).toBe(WIDGET_HEIGHT);
  for (const id of ["w2", "w5", "w6"]) {
    const after = pull(list, id, { width: 5000, height: 5000 });
    expect(pagesOf(lay(after)).findIndex((ids) => ids.includes(id)), id).toBe(0);
    expectSound(after, id);
  }
});

test("L08 a widget of page 2 moves up when a widget of page 1 makes room", () => {
  // Three full rows on page 1, the fourth widget on page 2.
  const list = widgets(4, "full");
  expect(pagesOf(lay(list))).toEqual([["w1", "w2", "w3"], ["w4"]]);
  let after = pull(list, "w1", { height: 240 });
  after = pull(after, "w2", { height: 240 });
  expect(pagesOf(lay(after))).toEqual([["w1", "w2", "w3", "w4"]]);
  expectSound(after);
});

test("L09 a widget of page 2 also moves up past a page break", () => {
  const list = [widget("w1", "full"), widget("w2", "full"), widget("w3", "full"), widget("w4", "full", { pageBreakBefore: true }), widget("w5", "full")];
  const after = pull(list, "w3", { width: 468 });
  const pages = pagesOf(lay(pull(pull(after, "w1", { height: 240 }), "w2", { height: 240 })));
  expect(pages[0]).toContain("w4");
  // What was behind it still starts its own page.
  expect(pages[1]).toEqual(["w5"]);
});

test("L10 with no room nothing moves", () => {
  const list = widgets(7);
  const after = pull(list, "w1", { width: 500 });
  expect(pagesOf(lay(after))).toEqual(pagesOf(lay(list)));
});

test("L11 a widget that gets narrower does not jump up to the row above", () => {
  const list = [widget("w1", "half", { width: 509 }), widget("w2", "half", { width: 546 }), widget("w3", "half", { width: 390 })];
  const after = pull(list, "w3", { width: 623, edge: "w" });
  const { positions } = lay(after);
  expect(positions.w2.y).toBeGreaterThan(positions.w1.y);
  expect(positions.w2.y).toBe(positions.w3.y);
});

test("L12 whatever is resized, the widgets stay on their pages and apart", () => {
  // A fixed sequence of pseudo-random resizes, so a failure can be repeated.
  let seed = 20261212;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const sizes: WidgetSize[] = ["third", "half", "full"];
  for (let run = 0; run < 1000; run += 1) {
    let list = Array.from({ length: 2 + Math.floor(random() * 11) }, (_, i) => widget(`w${i}`, sizes[Math.floor(random() * 3)]));
    for (let step = 0; step < 12; step += 1) {
      const id = list[Math.floor(random() * list.length)].id;
      const edge: ResizeEdge = random() < 0.3 && resizeLimits(list, lay(list), id, "w") ? "w" : "e";
      const width = MIN_WIDGET_WIDTH + Math.floor(random() * (PAGE_WIDTH + 200 - MIN_WIDGET_WIDTH));
      const height = MIN_WIDGET_HEIGHT + Math.floor(random() * 700);
      const only = random();
      const before = lay(list).pages.findIndex((page) => page.widgetIds.includes(id));
      list = pull(list, id, { ...(only < 0.7 ? { width } : {}), ...(only > 0.4 ? { height } : {}), edge });
      const note = `run ${run} step ${step}:`;
      expectSound(list, note);
      expect(lay(list).pages.findIndex((page) => page.widgetIds.includes(id)), `${note} never pushed to a later page`).toBeLessThanOrEqual(before);
    }
  }
});

test("L13 the chat tells a request about the report from a request for data", () => {
  for (const text of ["Show my report", "Can you take me to my report?", "open the report", "Where is my report?"]) expect(reportCommandIn(text), text).toBe("view");
  for (const text of ["Edit my report in the workspace", "Open the workspace"]) expect(reportCommandIn(text), text).toBe("edit");
  for (const text of ["Prepare a report on health", "Show GDP growth in Kenya", "Open data on the report on Ghana"]) expect(reportCommandIn(text), text).toBeNull();
});
