import type { Locator } from "@playwright/test";

import { Workbench, expect, expectNoOverlap, test } from "./workbench";

let workbench: Workbench;
test.beforeEach(async ({ page }) => {
  workbench = new Workbench(page);
});

/** A report of medium widgets on vertical pages, added in this order. */
async function report(...labels: string[]) {
  await workbench.openBlankCanvas();
  for (const label of labels) await workbench.add(label);
  await expect(workbench.cards).toHaveCount(labels.length);
  await workbench.waitForReport();
}

const node = (title: string) => workbench.canvas.locator(".react-flow__node", { has: workbench.page.getByRole("article", { name: title, exact: true }) });

async function frames() {
  const json = await workbench.json();
  return json.routes[0].pages.map((p) => p.sections.flatMap((s) => s.widgets.map((w) => ({ title: w.title, ...w.frame }))));
}
const titles = async () => (await frames()).map((page) => page.map((w) => w.title));
const frame = async (title: string) => (await frames()).flat().find((w) => w.title === title)!;

/** Drags from the middle of an element, and may stop before letting go. */
async function drag(from: Locator, dx: number, dy: number, drop = true) {
  const { mouse } = workbench.page;
  const box = (await from.boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await mouse.move(x, y);
  await mouse.down();
  await mouse.move(x + dx / 2, y + dy / 2, { steps: 6 });
  await mouse.move(x + dx, y + dy, { steps: 6 });
  if (drop) await mouse.up();
}

async function resize(title: string, axis: "e" | "w" | "s" | "se", dx: number, dy: number, drop = true) {
  await workbench.select(workbench.card(title));
  await workbench.page.waitForTimeout(400);
  await drag(node(title).locator(`[data-axis="${axis}"]`), dx, dy, drop);
}

test("V01 a new report is vertical", async () => {
  await report("Table");
  await expect(workbench.page.getByRole("button", { name: /^Freeform canvas/ })).toHaveAttribute("aria-pressed", "false");
  const sheet = (await workbench.printed.locator("[data-print-page]").first().boundingBox())!;
  expect(sheet.height).toBeGreaterThan(sheet.width);
});

test("V02 a page is filled before the next one starts", async () => {
  await report("Table", "Pie chart", "Bar chart", "Line chart", "Area chart", "Scatter plot", "Key figure");
  expect(await titles()).toEqual([["Table", "Pie chart", "Bar chart", "Line chart", "Area chart", "Scatter plot"], ["Key figure"]]);
});

test("V03 pulling the right edge resizes the widget beside it", async () => {
  await report("Table", "Pie chart", "Bar chart");
  await resize("Table", "e", 60, 0);
  const [table, pie, bar] = [await frame("Table"), await frame("Pie chart"), await frame("Bar chart")];
  expect(table.width).toBeGreaterThan(468);
  expect(pie.width).toBeLessThan(468);
  expect(table.width + pie.width + 24).toBeCloseTo(960, 0);
  expect(pie.y).toBe(table.y);
  expect(bar.width).toBe(468);
  await expectNoOverlap(workbench.cards);
});

test("V04 pulling the left edge resizes the widget before it", async () => {
  await report("Table", "Pie chart");
  await resize("Pie chart", "w", -60, 0);
  const [table, pie] = [await frame("Table"), await frame("Pie chart")];
  expect(pie.width).toBeGreaterThan(468);
  expect(table.width + pie.width + 24).toBeCloseTo(960, 0);
  // The first widget of a row has nothing on its left to resize.
  await workbench.select(workbench.card("Table"));
  await expect(node("Table").locator('[data-axis="w"]')).toHaveCount(0);
});

test("V05 the other widgets resize while the edge is being pulled", async () => {
  await report("Table", "Pie chart");
  const before = (await workbench.card("Pie chart").boundingBox())!.width;
  await resize("Table", "e", 60, 0, false);
  await expect.poll(async () => (await workbench.card("Pie chart").boundingBox())!.width).toBeLessThan(before - 20);
  // Escape gives everything its size back.
  await workbench.page.keyboard.press("Escape");
  await workbench.page.mouse.up();
  await expect.poll(async () => Math.round((await workbench.card("Pie chart").boundingBox())!.width)).toBe(Math.round(before));
});

test("V06 resizing stops at the edge of the page", async () => {
  await report("Table", "Pie chart", "Bar chart", "Line chart", "Area chart", "Scatter plot");
  const before = await frames();
  // Right side and bottom of the page: nowhere to go.
  await resize("Scatter plot", "se", 400, 300);
  expect(await frames()).toEqual(before);
  // From the left there is room, but not past the page.
  await resize("Area chart", "e", 900, 0);
  const area = await frame("Area chart");
  expect(area.x + area.width).toBeLessThanOrEqual(992 + 1);
  expect((await titles())[0]).toContain("Area chart");
});

test("V07 a widget that is resized does not move, and moves only when it is grabbed", async () => {
  await report("Table", "Pie chart", "Bar chart", "Line chart");
  const at = await frame("Bar chart");
  await resize("Bar chart", "e", 50, 0);
  await resize("Bar chart", "s", 0, 40);
  const after = await frame("Bar chart");
  expect({ x: after.x, y: after.y }).toEqual({ x: at.x, y: at.y });
  expect((await titles())[0]).toEqual(["Table", "Pie chart", "Bar chart", "Line chart"]);
  // Grabbed by its header and dropped on the first widget, it takes that place.
  const from = (await workbench.card("Line chart").boundingBox())!;
  const to = (await workbench.card("Table").boundingBox())!;
  await drag(workbench.card("Line chart").locator("header"), to.x - from.x - 20, to.y - from.y);
  await expect.poll(async () => (await titles())[0][0]).toBe("Line chart");
  await expectNoOverlap(workbench.cards);
});

test("V08 a widget of page 2 moves up when there is room on page 1", async () => {
  await report("Table", "Pie chart", "Bar chart");
  for (const title of ["Table", "Pie chart", "Bar chart"]) await workbench.menu(workbench.card(title), "Resize", "Large");
  await workbench.add("Line chart");
  await workbench.waitForReport();
  expect((await titles()).map((page) => page.length)).toEqual([3, 1]);
  await workbench.menu(workbench.card("Bar chart"), "Resize", "Medium");
  expect(await titles()).toEqual([["Table", "Pie chart", "Bar chart", "Line chart"]]);
  await expectNoOverlap(workbench.cards);
});

test("V09 making a widget lower also brings up the next page", async () => {
  await report("Table", "Pie chart", "Bar chart");
  for (const title of ["Table", "Pie chart", "Bar chart"]) await workbench.menu(workbench.card(title), "Resize", "Large");
  await workbench.add("Line chart");
  await workbench.waitForReport();
  for (const title of ["Table", "Pie chart"]) {
    await workbench.select(workbench.card(title));
    const height = workbench.properties.getByLabel("Height", { exact: true });
    await height.fill("240");
    await height.press("Enter");
  }
  expect((await titles())[0]).toContain("Line chart");
  await expectNoOverlap(workbench.cards);
});
