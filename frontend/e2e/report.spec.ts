import { readFile } from "node:fs/promises";
import { inflateRawSync } from "node:zlib";

import { Workbench, GUIDED_STEPS, expect, expectInside, expectNoOverlap, test, widgetsOf, type ReportJson } from "./workbench";

const QUESTION = "Kenya since 2019: income per person and what has changed";

let workbench: Workbench;
test.beforeEach(({ page }) => {
  workbench = new Workbench(page);
});

const suggested = () => workbench.page.locator('input[name="guided-template"]:checked');
const summary = () => workbench.page.getByRole("status").filter({ hasText: "Your report will contain" });

async function counts() {
  const [, pages, widgets] = /contain (\d+) pages? and (\d+) widgets?/.exec(await summary().innerText())!;
  return { pages: Number(pages), widgets: Number(widgets) };
}

/** A small report made by hand: a text block and a table, generated and on pages. */
async function smallReport() {
  await workbench.openBlankCanvas();
  await workbench.add("Text");
  await workbench.add("Table");
  await workbench.generate();
}

test("R01 the six guided steps end in a finished report", async () => {
  await workbench.openGuided();
  for (const title of GUIDED_STEPS) {
    await workbench.expectStep(title);
    if (title !== GUIDED_STEPS[5]) await workbench.next.click();
  }
  const expected = await counts();
  await workbench.next.click();
  await workbench.waitForReport();
  const json = await workbench.json();
  expect(json.counts).toMatchObject(expected);
  expect(json.query).toBe(QUESTION);
  expect(widgetsOf(json).every((w) => !w.proposed)).toBe(true);
  await expect(workbench.cards.getByText("Failed")).toHaveCount(0);
  await expectNoOverlap(workbench.cards);
  for (const card of await workbench.cards.all()) await expectInside(card);
});

test("R02 a missing answer is named and the step stays", async ({ page }) => {
  await workbench.openGuided();
  const question = page.getByLabel("What question should the report address?");
  await question.fill("");
  await workbench.next.click();
  await workbench.expectStep("Describe the report");
  await expect(question).toHaveAttribute("aria-invalid", "true");
  await expect(question).toBeFocused();
  await question.fill(QUESTION);

  await workbench.continueTo("Select the data sources");
  const sources = page.locator("form").locator('input[id^="guided-source-"]');
  for (const box of await sources.all()) if (await box.isChecked()) await box.uncheck({ force: true });
  await workbench.next.click();
  await workbench.expectStep("Select the data sources");
  await sources.first().check({ force: true });

  await workbench.continueTo("Select the page templates");
  while ((await suggested().count()) > 0) await suggested().first().uncheck({ force: true });
  await workbench.next.click();
  await workbench.expectStep("Select the page templates");
  await expect(page.getByText("Select at least one page template.")).toBeVisible();
});

test("R03 the suggested pages follow the type, the role and the length", async ({ page }) => {
  const suggestions = async (type: string, role: string, length: string) => {
    await workbench.openGuided();
    await page.getByText(type, { exact: true }).click();
    await workbench.next.click();
    await page.getByText(role, { exact: true }).click();
    await page.getByText(length, { exact: true }).click();
    await workbench.continueTo("Select the page templates");
    return suggested().evaluateAll((all) => all.map((e) => e.id.replace("guided-template-", "")));
  };
  const short = await suggestions("Country profile", "Economist", "Short");
  expect(short).toHaveLength(2);
  expect(await suggestions("Country profile", "Economist", "Medium")).toHaveLength(3);
  expect(await suggestions("Country profile", "Economist", "Long")).toHaveLength(4);
  expect(await suggestions("Thematic brief", "Economist", "Short")).not.toEqual(short);
  expect(await suggestions("Country profile", "Data Analyst", "Short")).not.toEqual(short);
});

test("R04 the pages follow the order in which templates are picked", async ({ page }) => {
  await workbench.openGuided();
  await workbench.continueTo("Select the page templates");
  while ((await suggested().count()) > 0) await suggested().first().uncheck({ force: true });
  // A chart page first, then a text page: the opposite of the order they are listed in.
  await page.locator("#guided-template-chart").check({ force: true });
  await page.locator("#guided-template-text").check({ force: true });
  await workbench.continueTo("Select the page layout");
  await workbench.next.click();
  await workbench.waitForReport();
  const pages = (await workbench.json()).routes[0].pages.map((p) => p.sections.flatMap((s) => s.widgets.map((w) => w.kind)));
  expect(pages).toHaveLength(2);
  expect(pages[0].some((kind) => kind !== "text")).toBe(true);
  expect(pages[1].every((kind) => kind === "text")).toBe(true);
});

test("R05 each size and number per page builds what its summary says", async ({ page }) => {
  test.setTimeout(360_000);
  const PER_PAGE = { full: [2, 3], half: [4, 6], third: [6, 9] } as const;
  const WIDTH = { full: 960, half: 468, third: 304 };
  for (const size of ["full", "half", "third"] as const) {
    for (const [choice, count] of PER_PAGE[size].entries()) {
      const note = `${size}, ${count} per page`;
      await workbench.openGuided();
      await workbench.continueTo("Select the page layout");
      await page.locator(`#guided-size-${size}`).check({ force: true });
      const layouts = page.locator('input[name="guided-layout"]');
      await expect(layouts).toHaveCount(2);
      await layouts.nth(choice).check({ force: true });
      const expected = await counts();
      expect(expected.pages, note).toBe(Math.ceil(expected.widgets / count));
      await workbench.next.click();
      await expect(page).toHaveURL(/\/workspace$/);
      await expect(workbench.cards.first()).toBeVisible({ timeout: 30_000 });
      const json = await workbench.json();
      expect(json.counts, note).toMatchObject(expected);
      // Full pages first, every widget at the size chosen.
      const perPage = json.routes[0].pages.map((p) => p.sections.flatMap((s) => s.widgets).length);
      expect(perPage.slice(0, -1).every((n) => n === count), `${note}: ${perPage}`).toBe(true);
      expect(new Set(widgetsOf(json).map((w) => w.frame.width)), note).toEqual(new Set([WIDTH[size]]));
      await expectNoOverlap(workbench.cards);
    }
  }
});

test("R23 every guided step has a way back, also with the browser", async ({ page }) => {
  await workbench.openGuided();
  await workbench.continueTo("Select the page layout");
  for (const title of [...GUIDED_STEPS].reverse().slice(1)) {
    await workbench.button("Back").click();
    await workbench.expectStep(title);
  }
  await workbench.continueTo("Set the scope");
  await page.goBack();
  await workbench.expectStep("Define the audience");
  // A finished step of the tracker leads back to it.
  await workbench.continueTo("Select the data sources");
  await page.getByRole("button", { name: /^Step 1, done/ }).first().click();
  await workbench.expectStep("Describe the report");
  await workbench.button("Back").click();
  await expect(page).toHaveURL(/\/start$/);
});

test("R24 a chosen answer is filled with colour and has no tick", async ({ page }) => {
  await workbench.openGuided();
  const fill = (input: string) =>
    page.locator(input).evaluate((element) => {
      const card = element.nextElementSibling ?? element.parentElement!;
      return { colour: getComputedStyle(card).backgroundColor, ticks: card.querySelectorAll(".lucide-check").length };
    });
  await workbench.continueTo("Select the page layout");
  const chosen = await fill("#guided-size-half");
  const other = await fill("#guided-size-full");
  expect(chosen.colour).not.toBe(other.colour);
  expect(chosen.ticks).toBe(0);
  await page.locator("#guided-size-full").check({ force: true });
  await expect.poll(async () => (await fill("#guided-size-full")).colour).toBe(chosen.colour);
  await expect.poll(async () => (await fill("#guided-size-half")).colour).toBe(other.colour);
  for (const title of [...GUIDED_STEPS].reverse()) {
    await workbench.expectStep(title);
    await expect(page.locator("form .lucide-check"), title).toHaveCount(0);
    if (title !== GUIDED_STEPS[0]) await workbench.button("Back").click();
  }
});

test("R06 the answers are kept when going back", async ({ page }) => {
  await workbench.openGuided();
  const question = page.getByLabel("What question should the report address?");
  await question.fill("How has inflation changed in Ghana?");
  await workbench.next.click();
  await page.getByLabel("Who is the intended audience?").fill("Ministry staff");
  await workbench.next.click();
  await page.getByText("Inflation", { exact: true }).click();
  await workbench.next.click();
  for (let i = 0; i < 3; i++) await workbench.button("Back").click();
  await expect(question).toHaveValue("How has inflation changed in Ghana?");
  await workbench.next.click();
  await expect(page.getByLabel("Who is the intended audience?")).toHaveValue("Ministry staff");
  await workbench.next.click();
  await expect(page.getByRole("checkbox", { name: "Inflation", exact: true })).toBeChecked();
});

test("R07 a failed widget leaves the others and can be retried", async () => {
  await workbench.openBlankCanvas();
  for (const label of ["Text", "Table", "Bar chart", "Pie chart", "Line chart"]) await workbench.add(label);
  await workbench.startRun();
  await expect(workbench.drawer).toContainText("Finished: 4 of 5 widgets done", { timeout: 60_000 });
  const retry = workbench.cards.getByRole("button", { name: /^Retry/ });
  await expect(retry).toHaveCount(1);
  await retry.click();
  await expect(workbench.drawer).toContainText("Finished: 5 of 5 widgets done", { timeout: 20_000 });
  await expect(retry).toHaveCount(0);
});

test("R08 generating again keeps numbers edited by hand", async () => {
  await smallReport();
  const table = workbench.card("Table");
  await workbench.closeGenerate();
  await workbench.select(table);
  await workbench.properties.getByLabel("Value").first().fill("424242");
  await workbench.startRun();
  await expect(workbench.content(table)).toHaveAttribute("aria-busy", "true");
  await expect(workbench.drawer).toContainText(/Finished:/, { timeout: 60_000 });
  // The demo run fails one widget on purpose: here, the table.
  await table.getByRole("button", { name: /^Retry/ }).click();
  await workbench.waitForReport();
  await expect(workbench.content(table)).toContainText("424,242");
});

test("R09 nothing is generated while generation is switched off", async ({ page }) => {
  await smallReport();
  // The switch is offered with a finalised version.
  await workbench.finalise();
  await page.getByRole("button", { name: "Stop all generation" }).click();
  await workbench.add("Pie chart");
  await expect(workbench.card("Pie chart").getByText("Proposed", { exact: true })).toBeVisible();
  await page.waitForTimeout(3000);
  await expect(workbench.card("Pie chart").getByText("Proposed", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Switch generation back on" }).click();
  await workbench.add("Stats card");
  await workbench.expectReady(workbench.card("Stats card"));
});

test("R10 downloading is locked until the report is finalised", async ({ page }) => {
  await smallReport();
  const download = page.getByRole("banner").getByRole("button", { name: /^Download/ });
  await expect(download).toHaveAttribute("aria-disabled", "true");
  expect(await workbench.json()).toMatchObject({ version: 1, status: "draft" });
  await workbench.finalise();
  await expect(workbench.drawer).toContainText("Version 1 finalised");
  await expect(download).not.toHaveAttribute("aria-disabled", "true");
  expect(await workbench.json()).toMatchObject({ version: 1, status: "final" });
  await workbench.closeGenerate();
  await download.click();
  const menu = page.getByRole("menu", { name: /format|download/i });
  for (const name of [/^PDF/, /^Word/, /^PowerPoint/, /^HTML/]) await expect(menu.getByRole("menuitem", { name })).toBeVisible();
});

test("R11 a change after finalising starts version 2", async ({ page }) => {
  await smallReport();
  await workbench.finalise();
  await workbench.closeGenerate();
  await workbench.select(workbench.card("Table"));
  await workbench.properties.getByLabel("Title", { exact: true }).fill("Income table");
  expect(await workbench.json()).toMatchObject({ version: 2, status: "draft" });
  const download = page.getByRole("banner").getByRole("button", { name: /^Download/ });
  await expect(download).toHaveAttribute("aria-disabled", "true");
  await workbench.openGenerate();
  await workbench.drawer.getByRole("button", { name: /^Finalise/ }).first().click();
  expect(await workbench.json()).toMatchObject({ version: 2, status: "final" });
});

test("R12 a new guided report is kept apart from the one that was open", async ({ page }) => {
  await workbench.openBlankCanvas();
  await workbench.add("Table");
  await workbench.expectReady(workbench.card("Table"));
  const old = await workbench.json();
  await workbench.buildGuided();
  const made = await workbench.json();
  expect(made.root_id).not.toBe(old.root_id);
  expect(made.counts.widgets).toBeGreaterThan(5);
  // The first one is still there, unchanged.
  await page.goto("/reports");
  await page.getByRole("button", { name: "Open Untitled report" }).click();
  await expect(workbench.card("Table")).toBeVisible();
  expect((await workbench.json()).root_id).toBe(old.root_id);
  // Deleted from the list, the other one is gone.
  await page.goto("/reports");
  page.once("dialog", (dialog) => void dialog.accept());
  await page.getByRole("button", { name: /^Delete / }).click();
  await expect(page.getByRole("heading", { name: "Other reports in progress" })).toHaveCount(0);
});

const pageIds = (json: ReportJson) =>
  json.routes[0].pages.map((p) => p.sections.flatMap((s) => s.widgets.map((w) => w.widget_instance_id)));

test("R13 pages can be moved", async ({ page }) => {
  await workbench.buildGuided();
  const before = pageIds(await workbench.json());
  expect(before.length).toBeGreaterThan(2);
  await workbench.selectPage(1);
  await page.getByRole("button", { name: "Move page 1 down" }).first().click();
  expect(pageIds(await workbench.json())).toEqual([before[1], before[0], ...before.slice(2)]);
  await page.getByRole("button", { name: "Move page 2 up" }).first().click();
  expect(pageIds(await workbench.json())).toEqual(before);
});

test("R13 a deleted page goes away with its widgets and can be brought back", async () => {
  await workbench.buildGuided();
  const before = pageIds(await workbench.json());
  await workbench.selectPage(1);
  await workbench.properties.getByRole("button", { name: /^Delete page 2 and/ }).first().click();
  const left = pageIds(await workbench.json());
  await workbench.properties.getByRole("button", { name: "Undo", exact: true }).click();
  expect(pageIds(await workbench.json())).toEqual(before);
  expect(left, "pages after the delete").toEqual([before[0], ...before.slice(2)]);
});

test("R13 a page deleted after pages were moved leaves no blank page", async ({ page }) => {
  await workbench.buildGuided();
  const before = pageIds(await workbench.json());
  await workbench.selectPage(1);
  await page.getByRole("button", { name: "Move page 1 down" }).first().click();
  await workbench.properties.getByRole("button", { name: /^Delete page 2 and/ }).first().click();
  expect(pageIds(await workbench.json())).toEqual([before[1], ...before.slice(2)]);
});

test("R14 a cleared canvas can be brought back", async ({ page }) => {
  await smallReport();
  await workbench.closeGenerate();
  const before = widgetsOf(await workbench.json());
  await page.getByRole("button", { name: "Clear canvas" }).click();
  await expect(workbench.cards).toHaveCount(0);
  await page.getByRole("button", { name: "Undo: bring back the deleted widgets" }).click();
  await expect(workbench.cards).toHaveCount(2);
  expect(widgetsOf(await workbench.json())).toEqual(before);
});

test("R15 freeform and pages show the same widgets", async ({ page }) => {
  await workbench.buildGuided();
  const ids = async () => (await workbench.jsonWidgets()).map((w) => w.widget_instance_id).sort();
  const before = await ids();
  const toggle = page.getByRole("button", { name: /^Freeform canvas/ });
  for (let i = 0; i < 2; i++) {
    await toggle.click();
    await expect(workbench.cards).toHaveCount(before.length);
    expect(await ids()).toEqual(before);
  }
});

// What changes on every run: generated ids and times.
const VOLATILE = /^(root_id|id|version_id|created_at|updated_at|generated_at|at|retrieved_at)$/;
function stable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, v]) => [key, VOLATILE.test(key) && v !== null ? "(changes)" : stable(v)])
    );
  }
  return typeof value === "string" ? value.replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, "(time)") : value;
}

test("R26 a report described on the canvas is made at once, with no details page", async ({ page }) => {
  await workbench.openBlankCanvas();
  await page.getByRole("button", { name: /^Request: Describe your report/ }).click();
  const form = page.getByRole("dialog");
  await form.getByRole("textbox", { name: /request/i }).first().fill("Uganda: prices since 2019");
  await form.getByRole("button", { name: "Create the report" }).click();
  await expect(form).toHaveCount(0);
  await expect(page.getByText("Check the details")).toHaveCount(0);
  await expect(workbench.cards.first()).toBeVisible();
  expect((await workbench.json()).query).toBe("Uganda: prices since 2019");
});

test("R27 clearing the request puts its defaults back, keeps the widgets and can be undone", async ({ page }) => {
  await workbench.openGuided();
  await page.getByRole("textbox").first().fill("My own question");
  await workbench.continueTo("Select the page layout");
  await workbench.next.click();
  await workbench.waitForReport();
  const widgets = await workbench.cards.count();
  const request = page.getByRole("button", { name: /^Request: / });
  await request.click();
  const details = page.getByRole("dialog", { name: "Report parameters" });
  await expect(details.getByRole("button", { name: /^Edit the request/ })).toBeVisible();
  await details.getByRole("button", { name: "Clear the request" }).click();
  await expect(page.getByRole("button", { name: /^Request: Describe your report/ })).toBeVisible();
  await expect(page.getByText("The request is back to its defaults.")).toBeVisible();
  expect(await workbench.cards.count()).toBe(widgets);
  await page.getByRole("button", { name: "Undo: bring back the request" }).click();
  expect((await workbench.json()).query).toBe("My own question");
});

test("R28 the request form has Clear the request, which resets every answer", async ({ page }) => {
  await workbench.openBlankCanvas();
  await page.getByRole("button", { name: /^Request: Describe your report/ }).click();
  const form = page.getByRole("dialog");
  const text = form.locator("#request-text");
  const audience = form.locator("#request-audience");
  const defaults = [await text.inputValue(), await audience.inputValue()];
  await text.fill("Something else");
  await audience.fill("Nobody");
  await form.locator("#request-source-wdi").uncheck({ force: true });
  await form.getByRole("button", { name: "Clear the request" }).click();
  await expect(text).toHaveValue(defaults[0]);
  await expect(audience).toHaveValue(defaults[1]);
  await expect(form.locator("#request-source-wdi")).toBeChecked();
});

test("R29 each source is only as wide as its name", async ({ page }) => {
  await workbench.openGuided();
  await workbench.continueTo("Select the data sources");
  const labels = page.locator('label[for^="guided-source-"]');
  await expect(labels).toHaveCount(3);
  for (const label of await labels.all()) expect((await label.boundingBox())!.width).toBeLessThan(420);
  const [first, second] = [(await labels.nth(0).boundingBox())!, (await labels.nth(1).boundingBox())!];
  expect(second.y).toBe(first.y);
});

test("R25 the JSON opens on the right and never covers the properties", async ({ page }) => {
  await workbench.buildGuided();
  const toggle = page.getByRole("button", { name: "Dev mode: view and edit the report as JSON" });
  const panel = page.getByRole("dialog", { name: "Dev mode" });
  const box = async () => (await panel.boundingBox())!;
  const width = page.viewportSize()!.width;
  await page.keyboard.press("Escape");
  if (await workbench.properties.isVisible()) await workbench.properties.getByRole("button", { name: "Close the properties and clear the selection" }).click();
  await toggle.click();
  await expect.poll(async () => Math.round((await box()).x + (await box()).width)).toBe(width);
  await workbench.select(workbench.cards.first());
  await expect(panel).toBeVisible();
  await expect
    .poll(async () => Math.round((await box()).x + (await box()).width))
    .toBe(Math.round((await workbench.properties.boundingBox())!.x));
  // The button that opened it stays in reach and closes it.
  await toggle.click();
  await expect(panel).toBeHidden();
});

test("R16 the JSON matches the approved copy", async () => {
  await workbench.buildGuided();
  const json = await workbench.json();
  expect(json.root_id).toMatch(/^report-[0-9a-f]{8}$/);
  expect(`${JSON.stringify(stable(json), null, 2)}\n`).toMatchSnapshot("guided-report.json");
});

test("R17 widget ids stay unique and do not change", async () => {
  await smallReport();
  await workbench.closeGenerate();
  const ids = async () => (await workbench.jsonWidgets()).map((w) => w.widget_instance_id);
  expect((await ids()).sort()).toEqual(["data-table-01", "text-block-01"]);
  await workbench.select(workbench.card("Table"));
  await workbench.properties.getByLabel("Title", { exact: true }).fill("Moved table");
  await workbench.card("Moved table").getByRole("button", { name: /earlier|up/i }).click();
  expect((await ids()).sort()).toEqual(["data-table-01", "text-block-01"]);
  await workbench.add("Table");
  await workbench.expectReady(workbench.card("Table"));
  expect((await ids()).sort()).toEqual(["data-table-01", "data-table-02", "text-block-01"]);
  await workbench.menu(workbench.card("Moved table"), "Delete (undoable)");
  await workbench.add("Text");
  const after = await ids();
  expect(after).toContain("data-table-02");
  expect(new Set(after).size).toBe(after.length);
});

/** The text parts of a Word or PowerPoint file, read straight from its zip. */
function zipText(file: Buffer, wanted: RegExp): string {
  let text = "";
  let end = file.length - 22;
  while (file.readUInt32LE(end) !== 0x06054b50) end--;
  let at = file.readUInt32LE(end + 16);
  for (let n = file.readUInt16LE(end + 10); n > 0; n--) {
    const [size, nameLength, extra, comment, local] = [
      file.readUInt32LE(at + 20), file.readUInt16LE(at + 28), file.readUInt16LE(at + 30), file.readUInt16LE(at + 32), file.readUInt32LE(at + 42),
    ];
    if (wanted.test(file.toString("utf8", at + 46, at + 46 + nameLength))) {
      const start = local + 30 + file.readUInt16LE(local + 26) + file.readUInt16LE(local + 28);
      const data = file.subarray(start, start + size);
      text += (file.readUInt16LE(at + 10) === 8 ? inflateRawSync(data) : data).toString("utf8").replace(/<[^>]+>/g, "");
    }
    at += 46 + nameLength + extra + comment;
  }
  return text;
}

for (const [format, extension, read] of [
  ["Word", "docx", (f: Buffer) => zipText(f, /^word\/document\.xml$/)],
  ["PowerPoint", "pptx", (f: Buffer) => zipText(f, /^ppt\/slides\/slide\d+\.xml$/)],
  ["HTML", "html", (f: Buffer) => f.toString("utf8")],
] as const) {
  test(`R18 the ${format} file holds every visible widget`, async ({ page }) => {
    await smallReport();
    await workbench.closeGenerate();
    await workbench.add("Pie chart");
    await workbench.expectReady(workbench.card("Pie chart"));
    await workbench.menu(workbench.card("Pie chart"), "Hide");
    await workbench.finalise();
    await workbench.closeGenerate();
    await page.getByRole("banner").getByRole("button", { name: /^Download/ }).click();
    const [file] = await Promise.all([
      page.waitForEvent("download", { timeout: 60_000 }),
      page.getByRole("menuitem", { name: new RegExp(`^${format}`) }).click(),
    ]);
    expect(file.suggestedFilename()).toMatch(new RegExp(`\\.${extension}$`));
    const text = read(await readFile(await file.path()));
    expect(text).toContain("Text block");
    expect(text).toContain("Table");
    expect(text).not.toContain("Pie chart");
  });
}

test("R19 the print view has every page with nothing cut off", async ({ page }) => {
  await workbench.buildGuided();
  const json = await workbench.json();
  const sheets = workbench.printed.locator("[data-print-page]");
  // The cover and the contents may be marked as pages as well.
  expect(await sheets.count()).toBeGreaterThanOrEqual(json.counts.pages);
  await expect(workbench.printed.locator("[data-print-widget]")).toHaveCount(json.counts.widgets);
  const cut = await workbench.printed.locator("[data-print-widget]").evaluateAll((widgets) =>
    widgets.flatMap((w) => {
      const a = w.getBoundingClientRect();
      const b = w.closest("[data-print-page]")!.getBoundingClientRect();
      const inside = a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1;
      return inside ? [] : [w.getAttribute("data-print-widget")];
    })
  );
  expect(cut).toEqual([]);
  // The PDF button opens the browser's print dialog.
  await page.evaluate(() => Object.assign(window, { printed: 0, print: () => ((window as unknown as { printed: number }).printed += 1) }));
  await workbench.finalise();
  await workbench.closeGenerate();
  await page.getByRole("banner").getByRole("button", { name: /^Download/ }).click();
  await page.getByRole("menuitem", { name: /^PDF/ }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(1);
  const pdf = await page.pdf({ preferCSSPageSize: true });
  expect(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)?.length).toBe(json.counts.pages + 2);
});

test("R20 the Reports page opens the chosen version", async ({ page }) => {
  await smallReport();
  await workbench.finalise();
  await workbench.closeGenerate();
  await workbench.select(workbench.card("Table"));
  await workbench.properties.getByLabel("Title", { exact: true }).fill("Second version");
  await workbench.openGenerate();
  await workbench.drawer.getByRole("button", { name: /^Finalise/ }).first().click();
  await page.goto("/reports");
  page.on("dialog", (dialog) => void dialog.accept());
  await expect(page.getByRole("button", { name: /^Open Version \d/ })).toHaveCount(2);
  await page.getByRole("button", { name: /^Open Version 1/ }).click();
  await expect(page).toHaveURL(/\/workspace$/);
  await expect(workbench.card("Table")).toBeVisible();
  await expect(workbench.card("Second version")).toHaveCount(0);
});

test("R21 an unfinished report is kept after a refresh", async ({ page }) => {
  await workbench.buildGuided();
  await workbench.select(workbench.cards.nth(1));
  await workbench.properties.getByLabel("Title", { exact: true }).fill("Kept after a refresh");
  const before = await workbench.json();
  await page.reload();
  await expect(workbench.card("Kept after a refresh")).toBeVisible({ timeout: 30_000 });
  expect(await workbench.json()).toEqual(before);
  await expect(page.getByRole("button", { name: "Close and go to the blank canvas" })).toHaveCount(0);
  await workbench.finalise();
  await expect(workbench.drawer).toContainText("Version 1 finalised");
});

test("R22 a widget with no data names the report's request", async () => {
  await workbench.buildGuided();
  const card = workbench.card("Table").or(workbench.card("Bar chart")).first();
  await workbench.select(card);
  const remove = workbench.properties.getByRole("button", { name: "Remove row 1", exact: true });
  while (await remove.isVisible()) await remove.click();
  await expect(workbench.content(card)).toContainText(`There is no existing data for “${QUESTION}” in the`);
});
