import { expect } from "@playwright/test";

import { test } from "./workbench";

// The live-mode build (NEXT_PUBLIC_DATA_MODE=live) against the mock API in e2e/live/mock-api.mjs.
// Run with: npm run test:e2e:live. The main promise of live mode is checked first: no screen shows
// sample data, simulated content or fixtures, whatever the API answers.

const API = "http://localhost:8788/api/v1";
// No word boundaries: the page's text runs elements together ("...ReportSample data").
const SAMPLE = /sample|simulat|fixture/i;

test.beforeEach(async ({ request, page }) => {
  await request.post(`${API}/__reset`);
  // Records sample text the moment it appears, so text that shows only for a while (a reply being
  // written, a loading state) is caught too, not only what is on the page at the end.
  await page.addInitScript((source) => {
    const pattern = new RegExp(source, "i");
    const seen: string[] = [];
    (window as unknown as { __sampleSeen: string[] }).__sampleSeen = seen;
    const check = (text: string | null | undefined) => {
      if (text && pattern.test(text)) seen.push(text.trim().slice(0, 120));
    };
    new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === "characterData") check(record.target.textContent);
        for (const node of record.addedNodes) check(node.textContent);
      }
    }).observe(document, { subtree: true, childList: true, characterData: true });
  }, SAMPLE.source);
});

test.afterEach(async ({ page }) => {
  const seen = await page.evaluate(() => (window as unknown as { __sampleSeen?: string[] }).__sampleSeen ?? []);
  expect(seen, "sample text shown at any moment").toEqual([]);
});

const SCREENS: { path: string; ready: (page: import("@playwright/test").Page) => Promise<void> }[] = [
  { path: "/home", ready: (page) => expect(page.getByRole("heading", { level: 1 })).toBeVisible() },
  { path: "/start", ready: (page) => expect(page.locator("main")).toBeVisible() },
  { path: "/guided", ready: (page) => expect(page.locator("main")).toBeVisible() },
  { path: "/workspace", ready: (page) => expect(page.locator("main").first()).toBeVisible() },
  { path: "/reports", ready: (page) => expect(page.getByText("Kenya since 2019: income per person")).toBeVisible() },
  { path: "/chat", ready: (page) => expect(page.getByRole("textbox", { name: "Message" })).toBeVisible() },
];

for (const screen of SCREENS) {
  test(`L1 ${screen.path} shows no sample data`, async ({ page }) => {
    await page.goto(screen.path);
    await screen.ready(page);
    // The access check has passed: the app, not the waiting screen, is on show.
    await expect(page.getByText("Checking your access")).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText(SAMPLE);
  });
}

test("L2 the Reports page lists the reports the API keeps", async ({ page }) => {
  await page.goto("/reports");
  const kenya = page.getByRole("listitem").filter({ hasText: "Kenya since 2019: income per person" });
  const trade = page.getByRole("listitem").filter({ hasText: "Trade in East Africa" });
  await expect(kenya).toContainText("11 of 12 figures verified");
  await expect(kenya).toContainText("Draft");
  await expect(trade).toContainText("No figures available");
  await expect(trade).toContainText("Outline ready");

  // Delete asks first, then calls the API: the report stays gone after a reload.
  page.once("dialog", (dialog) => void dialog.accept());
  await trade.getByRole("button", { name: "Delete Trade in East Africa" }).click();
  await expect(trade).toHaveCount(0);
  await page.reload();
  await expect(kenya).toBeVisible();
  await expect(page.getByText("Trade in East Africa")).toHaveCount(0);
});

test("L3 the chat answers from the API and offers no sample agent", async ({ page }) => {
  await page.goto("/chat");
  await expect(page.getByRole("button", { name: "Agent", exact: true })).toHaveCount(0);
  const box = page.getByRole("textbox", { name: "Message" });
  await box.fill("Inflation in Kenya and Uganda, 2019 to 2021");
  await box.press("Enter");
  await expect(page.getByText("Response ready.")).toBeAttached();
  await expect(page.getByText("Inflation: line chart").first()).toBeVisible();
  await expect(page.locator("body")).not.toContainText(SAMPLE);
});

test("L5 New chat starts a chat of its own, not one whose messages are not read yet", async ({ page }) => {
  await page.goto("/chat");
  await expect(page.getByRole("textbox", { name: "Message" })).toBeVisible();
  await page.getByRole("button", { name: "New chat" }).first().click();
  const created = page.waitForRequest((request) => request.method() === "POST" && request.url().endsWith("/api/v1/chats"), {
    timeout: 15_000,
  });
  const box = page.getByRole("textbox", { name: "Message" });
  await box.fill("GDP growth in Ghana and Senegal, 2015 to 2022");
  await box.press("Enter");
  await created;
  await expect(page.getByText("Response ready.")).toBeAttached();
});

test("L10 the message box stays in place while the first answer is prepared, then drops to the bottom", async ({ page }) => {
  // The answer's stream is held back until the waiting state has been looked at.
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/messages/*/events", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/chat");
  const box = page.getByRole("textbox", { name: "Message" });
  const top = async () => (await box.boundingBox())!.y;
  await expect(page.getByText("Which data would you like to explore?")).toBeVisible();
  const start = await top();
  await box.fill("Inflation in Kenya and Uganda, 2019 to 2021");
  await box.press("Enter");
  const waiting = page.getByText("Preparing a response…");
  await expect(waiting).toBeVisible();
  expect(Math.abs((await top()) - start)).toBeLessThan(2);
  // The starting points are gone, though their place is kept.
  await expect(page.getByText("Compare economies")).toBeHidden();
  const line = (await waiting.boundingBox())!;
  expect(start - (line.y + line.height)).toBeLessThan(80);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  release();
  await expect(page.getByText("Response ready.")).toBeAttached();
  expect(await top()).toBeGreaterThan(start + 100);
});

test("L11 the chats sidebar stays open from chat to chat, and has its own close button", async ({ page }) => {
  await page.goto("/chat");
  const rail = page.getByRole("button", { name: "Chats", exact: true });
  await rail.click();
  const panel = page.getByRole("region", { name: "Chats" });
  const rows = panel.getByRole("listitem");
  await expect(rows.nth(2)).toBeVisible();
  for (const index of [1, 2]) {
    await rows.nth(index).getByRole("button").first().click();
    await expect(panel).toBeVisible();
  }
  await panel.getByRole("button", { name: "Close Chats" }).click();
  await expect(panel).toHaveCount(0);
  await expect(rail).toBeFocused();
});

test("L12 Add to report starts a new report when the open one is finalised", async ({ page }) => {
  await page.goto("/reports");
  await page.getByRole("listitem").filter({ hasText: "Prices in Ghana" }).getByRole("button", { name: /^Open/ }).click();
  await expect(page).toHaveURL(/\/workspace/);
  await expect(page.getByText("Inflation in Ghana").first()).toBeVisible();
  await page.getByRole("link", { name: "Chat", exact: true }).click();
  const box = page.getByRole("textbox", { name: "Message" });
  await box.fill("Inflation in Kenya and Uganda, 2019 to 2021");
  await box.press("Enter");
  await expect(page.getByText("Response ready.")).toBeAttached();

  const sent = () => page.waitForResponse((response) => response.url().endsWith("/widgets/from-chat"));
  const first = sent();
  await page.getByRole("button", { name: /^Add to report.*bar chart/ }).click();
  const made = await first;
  expect(made.url()).toContain("/reports/new/");
  expect(made.status()).toBe(201);
  await expect(page.getByRole("button", { name: /^View report.*bar chart/ })).toBeVisible();
  if (process.env.SHOT_ADD) await page.screenshot({ path: process.env.SHOT_ADD });

  // The new report is a draft and open now, so the next widget can go into it.
  const second = sent();
  await page.getByRole("button", { name: /^Add to report.*line chart/ }).click();
  const choice = page.getByRole("menuitem").first();
  if (await choice.isVisible().catch(() => false)) await choice.click();
  const into = await second;
  expect(into.status()).toBe(201);
  expect(into.url()).not.toContain("/reports/new/");
});

test("L9 the top bar's Workspace opens the chat, and from the chat the canvas", async ({ page }) => {
  await page.goto("/reports");
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link")).toHaveText(["Reports", "Guided report", "Workspace"]);
  await expect(page.getByRole("button", { name: "Menu", exact: true })).toHaveCount(0);
  await nav.getByRole("link", { name: "Workspace" }).click();
  await expect(page).toHaveURL(/\/chat/);
  await nav.getByRole("link", { name: "Workspace" }).click();
  await expect(page).toHaveURL(/\/workspace/);
  await page.getByRole("link", { name: "Chat", exact: true }).click();
  await expect(page).toHaveURL(/\/chat/);
});

// The designs the Add widget menu offers with the API on: all but rich text, whose formatting the API does not keep.
const LIVE_MENU = ["Text", "Key figure", "Stats card", "Bar chart", "Line chart", "Area chart", "Scatter plot", "Pie chart", "Table", "Country map", "Image"];

/** Answers the guided flow's first four steps for Kenya's GDP growth, 2021 to 2023, so its Widgets step
 *  is open. Kenya is named in the request, so step 3 has it chosen already. */
async function guidedAnswers(page: import("@playwright/test").Page) {
  await page.goto("/guided");
  const next = page.getByRole("button", { name: "Continue" });
  const request = page.getByRole("textbox", { name: "What topics should the report address?" });
  await expect(request).toHaveAttribute("placeholder", /For example/);
  await request.fill("How has GDP growth in Kenya changed?");
  await page.getByText("Country profile", { exact: true }).click();
  await next.click();
  await page.getByText("Policymakers", { exact: true }).click();
  await next.click();
  await expect(page.getByText("Found in your request: Kenya.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove Kenya" })).toBeVisible();
  // The period is a slider in a small pop-up: arrows move a year, Page Up and Page Down ten.
  await page.getByRole("button", { name: /^Period:/ }).click();
  const from = page.getByRole("slider", { name: "Period: from year" });
  for (const key of ["Home", "PageUp", "PageUp", "PageUp", "ArrowRight"]) await from.press(key);
  const to = page.getByRole("slider", { name: "Period: to year" });
  for (const key of ["ArrowLeft", "ArrowLeft"]) await to.press(key);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Period: 2021 to 2023" })).toBeVisible();
  // GDP growth is named in the request, so it is chosen too.
  await expect(page.getByText("Found in your request: GDP growth.")).toBeVisible();
  await next.click();
  // Data360 is the one source.
  await expect(page.getByText("World Development Indicators")).toHaveCount(0);
  await next.click();
}

/** How far the data has come: beside the step on a wide screen. */
const dataStatus = (page: import("@playwright/test").Page) => page.getByRole("region", { name: "Your data" });
/** The report's widgets in the Widgets step, one list item each. */
const reportWidgets = (page: import("@playwright/test").Page) => page.getByRole("region", { name: /in the report$/ }).locator(":scope > ol > li");

/** Chooses one of the things that can be done with a widget of the report. */
async function widgetOption(page: import("@playwright/test").Page, name: string, option: string) {
  await page.getByRole("button", { name: `Options of ${name}`, exact: true }).click();
  await page.getByRole("menuitem", { name: option, exact: true }).click();
}

/** Creates one widget in the Widgets step: the blank one is pressed, then each element is added from its menu. */
async function composeWidget(page: import("@playwright/test").Page, elements: { kind: string; indicator?: string }[]) {
  const form = page.getByRole("region", { name: "Create a widget" });
  await form.getByRole("button", { name: "Create a widget", exact: true }).click();
  for (const [at, { kind, indicator }] of elements.entries()) {
    await form.getByRole("button", { name: "Add an element" }).click();
    await page.getByRole("menuitem", { name: kind, exact: true }).click();
    const picks = form.getByRole("combobox", { name: `Indicator of element ${at + 1}` });
    await expect(picks).toHaveCount(1);
    if (indicator) await picks.selectOption({ label: indicator });
  }
}

/**
 * Walks the guided flow for that request: with the first widget it suggests or the ones given by their
 * elements, on pages or Freeform.
 */
async function guidedReport(page: import("@playwright/test").Page, { freeform = false, widgets }: { freeform?: boolean; widgets?: string[][] } = {}) {
  await guidedAnswers(page);
  const next = page.getByRole("button", { name: "Continue" });
  await expect(dataStatus(page).getByText(/^3 values for 1 economy, 2021 to 2023/)).toBeVisible();
  // Nothing is in the report until it is added.
  await next.click();
  await expect(page.getByRole("alert").filter({ hasText: "Add at least one widget." })).toBeVisible();
  if (widgets) for (const elements of widgets) await composeWidget(page, elements.map((kind) => ({ kind })));
  else await page.getByRole("button", { name: "Add Suggested widget 1 to the report" }).click();
  const count = widgets?.length ?? 1;
  await expect(reportWidgets(page)).toHaveCount(count);
  await next.click();
  if (freeform) {
    await page.getByText("Freeform", { exact: true }).click();
    await expect(page.getByText(/^\d+ widgets? on a freeform canvas/)).toBeVisible();
  } else {
    await expect(page.getByText(/^\d+ widgets? on \d+ pages?/)).toBeVisible();
  }
  // The layout is shown with the widgets themselves.
  await expect(page.getByRole("region", { name: "Preview" })).toBeVisible();
  await page.getByRole("button", { name: "Build the report" }).click();
  // The canvas says what is happening while the API plans the report and fetches its data.
  await expect(page.getByText("Preparing your report")).toBeVisible();
}

test("L6 the guided flow sends its widgets to the API, which plans and generates the report", async ({ page, request }) => {
  await guidedReport(page);
  await expect(page).toHaveURL(/\/workspace/);
  // Generated: the numbers are the API's, and verified.
  await expect(page.getByRole("button", { name: /5\.7/ }).first()).toBeVisible({ timeout: 15_000 });
  const intake = (await (await request.get(`${API}/__sent`)).json()).at(-1);
  expect(intake.economies).toEqual(["KEN"]);
  expect(intake.sources).toEqual(["data360"]);
  expect(intake.period).toEqual({ from: 2021, to: 2023 });
  type Sent = { layout: string; widgets: { elements: unknown[]; layout: { height_px: number } }[] };
  for (const choice of intake.pages as Sent[]) expect(typeof choice.layout).toBe("string");
  const built = (intake.pages as Sent[]).flatMap((choice) => choice.widgets);
  expect(built.map((widget) => widget.elements)).toEqual([
    [{ type: "kpi", figures: "one" }, { type: "chart", chart_type: "line" }, { type: "narrative" }],
  ]);
  for (const widget of built) expect(widget.layout.height_px).toBeGreaterThan(0);
});

test("L8 Freeform sends the widgets, opens a freeform canvas, and the request can be edited in steps", async ({ page, request }) => {
  await guidedReport(page, { freeform: true });
  await expect(page.getByRole("button", { name: /5\.7/ }).first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Preparing your report")).toHaveCount(0);
  const intake = (await (await request.get(`${API}/__sent`)).json()).at(-1);
  expect(intake.pages).toHaveLength(1);
  expect(intake.pages[0].widgets).toHaveLength(1);
  await expect(page.getByRole("button", { name: /^Freeform canvas/ })).toHaveAttribute("aria-pressed", "true");

  // Edit the request goes back to step 1 with the request filled in.
  await page.getByRole("button", { name: /^Request:/ }).click();
  const menu = page.getByRole("dialog", { name: "Report parameters" });
  await expect(menu.getByRole("button", { name: "New report from this request" })).toBeVisible();
  await menu.getByRole("button", { name: "Edit the request" }).click();
  await expect(page).toHaveURL(/\/guided\?step=report/);
  await expect(page.getByRole("textbox", { name: "What topics should the report address?" })).toHaveValue("How has GDP growth in Kenya changed?");
});

test("L7 the eleven designs are offered and drawn from the API's data", async ({ page }) => {
  await guidedReport(page, { widgets: [["Line chart"], ["Table"]] });
  await expect(page.getByRole("button", { name: /5\.7/ }).first()).toBeVisible({ timeout: 15_000 });

  // A chart switches between the five chart styles the API offers, drawn by the designed chart.
  // An element has no controls on it but its menu.
  await expect(page.getByRole("group", { name: "Chart type" })).toHaveCount(0);
  const openMenu = () => page.getByRole("button", { name: /^Options: / }).first().click();
  await openMenu();
  const menu = page.getByRole("dialog", { name: /^Options: / });
  const styles = menu.getByRole("group", { name: "Chart type" });
  for (const name of ["Line", "Bar", "Area", "Pie", "Scatter"]) await expect(styles.getByRole("button", { name })).toBeVisible();
  await styles.getByRole("button", { name: "Pie" }).click();
  await expect(styles.getByRole("button", { name: "Pie" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".recharts-pie").first()).toBeAttached();

  // The same widget shows statistics of its values: 7.6, 4.8 and 5.7 in the mock API.
  const calculation = menu.getByRole("region", { name: "Calculate" }).getByRole("combobox", { name: "Calculation" });
  await calculation.selectOption("Summary");
  const summary = page.getByRole("table", { name: /^Statistics for/ }).first();
  await expect(summary.getByRole("row", { name: /^Mean/ })).toContainText("6.03");
  await expect(summary.getByRole("row", { name: /^Median/ })).toContainText("5.7");
  await expect(summary.getByRole("row", { name: /^Standard deviation/ })).toContainText("1.43");
  await expect(summary.getByRole("row", { name: /^Minimum/ })).toContainText("4.8 (2022)");
  await expect(summary.getByRole("row", { name: /^Trend per year/ })).toContainText("-0.95");
  await expect(page.getByText("These figures are not verified against the source.").first()).toBeVisible();
  await calculation.selectOption("Box plot");
  await expect(page.getByText(/^Too few values for a box plot/).first()).toBeVisible();
  await calculation.selectOption("None");
  await expect(summary).toHaveCount(0);
  await page.keyboard.press("Escape");

  // The same choice is in the widget's properties, and each follows the other.
  const chart = page.locator(".react-flow__node").filter({ has: page.locator(".recharts-wrapper") }).first();
  await chart.locator("[data-widget-content]").click({ position: { x: 4, y: 4 } });
  const inProperties = page.locator("[data-properties]").getByRole("region", { name: "Calculate" }).getByRole("combobox", { name: "Calculation" });
  await expect(inProperties).toHaveValue("values");
  await inProperties.selectOption("Summary");
  await expect(summary.getByRole("row", { name: /^Mean/ })).toContainText("6.03");
  if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-calculate.png` });
  await openMenu();
  await expect(calculation).toHaveValue("summary");
  await calculation.selectOption("None");
  await page.keyboard.press("Escape");
  await expect(inProperties).toHaveValue("values");
  await expect(summary).toHaveCount(0);

  const add = async (name: string) => {
    await page.getByRole("button", { name: "Add widget" }).click();
    await page.getByRole("menuitem", { name: `Add ${name}`, exact: true }).click();
  };
  await page.getByRole("button", { name: "Add widget" }).click();
  for (const name of LIVE_MENU) await expect(page.getByRole("menuitem", { name: `Add ${name}`, exact: true })).toBeVisible();
  await expect(page.getByRole("menuitem")).toHaveCount(LIVE_MENU.length);
  await page.keyboard.press("Escape");

  // A design of a chart adds the API's chart in that style, and saves the style.
  const before = await page.locator(".recharts-bar-rectangle").count();
  await add("Bar chart");
  await expect.poll(() => page.locator(".recharts-bar-rectangle").count()).toBeGreaterThan(before);

  // The key figures and the table show the API's numbers with their verified tick, which opens the evidence.
  await add("Stats card");
  await add("Table");
  await expect(page.getByRole("button", { name: "Evidence for 7.6" }).first()).toBeVisible();

  await add("Country map");
  await expect(page.getByText("The latest year with a value for every economy shown.").first()).toBeVisible();

  await add("Image");
  const choose = page.getByRole("button", { name: "Choose a picture" }).last();
  await expect(choose).toBeVisible();
  const chooser = page.waitForEvent("filechooser");
  await choose.click();
  // A 1 by 1 PNG.
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  await (await chooser).setFiles({ name: "port.png", mimeType: "image/png", buffer: png });
  await expect(page.locator("img[src^='blob:']").last()).toBeVisible();
  await expect(page.getByRole("button", { name: "Replace the picture" }).last()).toBeVisible();
});

test("L13 Dev mode shows the selected page or widget as JSON, and the JSON and the canvas change each other", async ({ page, request }) => {
  await guidedReport(page, { widgets: [["Line chart"], ["Table"]] });
  await expect(page.getByRole("button", { name: /5\.7/ }).first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Preparing your report")).toHaveCount(0);
  const toggle = page.locator("[data-properties]").getByRole("radio", { name: "Dev mode" });
  // The inputs lie under their labels, as every chip of the app does, so the label takes the press.
  const show = (name: "Properties" | "Dev mode") => page.locator("[data-properties] label", { hasText: name }).first().click();
  const properties = page.locator("[data-properties]");
  const widgetCode = properties.getByRole("textbox", { name: "Widget JSON" });
  const pageCode = properties.getByRole("textbox", { name: "Page JSON" });
  const apply = properties.getByRole("button", { name: "Apply changes" });
  const edit = properties.getByRole("button", { name: "Edit", exact: true });
  const discard = properties.getByRole("button", { name: "Discard changes" });

  type Widget = {
    entity_type: string; widget_instance_id: string; kind: string; title: string; size: string;
    visual: string; template: string | null; legend: string[] | null;
    content: { api: { id: string; title: string; content: { chart_type?: string; series?: { points: { display: string }[] }[] } } };
  };
  type Page = { entity_type: string; page_id: string; sections: { widgets: Widget[] }[] };
  type Stored = { pages: { widgets: { id: string; title: string; state: string; width: string; content: { chart_type?: string } }[] }[] };
  const reportId = await page.evaluate(() => sessionStorage.getItem("atlas.report"));
  const stored = async () => ((await (await request.get(`${API}/reports/${reportId}`)).json()) as Stored).pages.flatMap((p) => p.widgets);
  const readWidget = async () => JSON.parse(await widgetCode.inputValue()) as Widget;
  const readPage = async () => JSON.parse(await pageCode.inputValue()) as Page;
  const write = async (code: typeof widgetCode, value: unknown) => {
    await code.fill(JSON.stringify(value, null, 2));
    await apply.click();
  };
  const changeWidget = async (change: (widget: Widget) => void) => {
    const widget = await readWidget();
    change(widget);
    await write(widgetCode, widget);
  };
  const select = async (card: import("@playwright/test").Locator) => {
    await card.locator("[data-widget-content]").click({ position: { x: 4, y: 4 } });
    await expect(properties).toBeVisible();
  };
  const selectPage = (n: number) =>
    page.locator("#canvas-main").getByRole("button", { name: `Select page ${n}`, includeHidden: true }).click();

  // Nothing selected: no toggle. It belongs to the properties of a page or a widget.
  await expect(toggle).toHaveCount(0);

  // A page: its own JSON, as a tree that folds like the browser's inspector; Edit shows the text to change.
  await selectPage(1);
  await expect(toggle).not.toBeChecked();
  await expect(properties.locator(".json-tree")).toHaveCount(0);
  await show("Dev mode");
  await expect(toggle).toBeChecked();
  const tree = properties.locator(".json-tree");
  await expect(tree).toBeVisible();
  await page.getByRole("button", { name: "Collapse all" }).click();
  await expect(tree.locator("details[open]")).toHaveCount(0);
  await page.getByRole("button", { name: "Expand all" }).click();
  await expect(tree.locator("details:not([open])")).toHaveCount(0);
  await edit.click();
  expect(await readPage()).toMatchObject({ entity_type: "page", page_id: "page-1" });
  if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-page.png` });

  // A widget: Dev mode stays on, and shows that widget alone.
  const card = page.locator(".react-flow__node").filter({ has: page.locator(".recharts-wrapper") }).first();
  const id = (await card.getAttribute("data-id"))!;
  const chart = page.locator(`.react-flow__node[data-id="${id}"]`);
  const style = async (name: string) => {
    await chart.getByRole("button", { name: /^Options: / }).click();
    await page.getByRole("group", { name: "Chart type" }).getByRole("button", { name }).click();
    await page.keyboard.press("Escape");
  };
  await select(chart);
  await expect(toggle).toBeChecked();
  await expect(pageCode).toHaveCount(0);
  await expect(widgetCode).toBeVisible();
  expect(await readWidget()).toMatchObject({ entity_type: "widget", kind: "chart", content: { api: { id } } });
  if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-widget.png` });

  // Canvas to JSON: a chart style picked on the canvas shows in it.
  await style("Bar");
  await expect.poll(async () => (await readWidget()).content.api.content.chart_type).toBe("bar");
  // The widget names its visual and what its legend lists, and no template, as the person built it. They
  // are read from the widget, so editing them is refused.
  const node = await readWidget();
  expect(node.visual).toBe("bar");
  expect(node.template).toBeNull();
  expect(node.legend?.length ?? 0).toBeGreaterThan(0);
  await changeWidget((widget) => void (widget.visual = "pie"));
  await expect(page.getByText(/visual cannot be changed here/)).toBeVisible();
  await discard.click();

  // JSON to canvas: title, chart style and size, on the canvas and in the API.
  await changeWidget((widget) => {
    widget.title = "Written in the JSON";
    widget.content.api.content.chart_type = "area";
    widget.size = widget.size === "full" ? "half" : "full";
  });
  await expect(page.getByText("Changes applied to the report.").first()).toBeVisible();
  await expect(chart.getByText("Written in the JSON").first()).toBeVisible();
  await expect(chart.locator(".recharts-area").first()).toBeAttached();
  await expect.poll(async () => (await stored()).find((w) => w.id === id)).toMatchObject({ title: "Written in the JSON", content: { chart_type: "area" } });
  const size = (await readWidget()).size;
  await expect.poll(async () => (await stored()).find((w) => w.id === id)?.width).toBe(size);
  await expect.poll(async () => (await readWidget()).content.api.title).toBe("Written in the JSON");

  // What cannot be changed says so, and nothing of that edit is applied.
  await changeWidget((widget) => {
    widget.title = "Not applied";
    widget.content.api.content.series![0].points[0].display = "99.9";
  });
  await expect(page.getByText(/figures come from the data source and cannot be typed/)).toBeVisible();
  await expect(chart.getByText("Not applied")).toHaveCount(0);
  await widgetCode.fill("{ not json");
  await apply.click();
  await expect(page.getByText(/This is not valid JSON/)).toBeVisible();
  await write(widgetCode, []);
  await expect(page.getByText(/JSON has a value it cannot take/)).toBeVisible();
  await discard.click();

  // An edit that waits survives a change on the canvas and another selection.
  const pending = await readWidget();
  pending.title = "Waiting";
  await widgetCode.fill(JSON.stringify(pending, null, 2));
  await style("Line");
  await expect(page.getByText(/The report has changed since you started editing/)).toBeVisible();
  await selectPage(1);
  await expect(pageCode).toBeVisible();
  await expect(discard).toHaveCount(0);
  await select(chart);
  expect((await readWidget()).title).toBe("Waiting");
  await apply.click();
  await expect(chart.getByText("Waiting").first()).toBeVisible();
  expect((await readWidget()).content.api.content.chart_type).toBe("line");

  // The order of the page's JSON is the order on the page, and a widget taken out of it leaves the page.
  await selectPage(1);
  const widgetsOf = (one: Page) => one.sections.flatMap((section) => section.widgets);
  const start = await readPage();
  const order = widgetsOf(start).map((widget) => widget.widget_instance_id);
  expect(order.length).toBeGreaterThan(1);
  await write(pageCode, { ...start, sections: [{ ...start.sections[0], widgets: widgetsOf(start).reverse() }] });
  await expect.poll(async () => widgetsOf(await readPage())[0].widget_instance_id).not.toBe(order[0]);
  const reversed = await readPage();
  const gone = widgetsOf(reversed)[0];
  await write(pageCode, {
    ...reversed,
    sections: [{ ...reversed.sections[0], widgets: widgetsOf(reversed).slice(1) }],
  });
  await expect(page.locator(`.react-flow__node[data-id="${gone.content.api.id}"]`)).toHaveCount(0);
  await expect.poll(async () => (await stored()).find((w) => w.id === gone.content.api.id)?.state).toBe("hidden");

  // Off again: the properties are back.
  if ((await toggle.count()) === 0) await selectPage(1);
  await show("Properties");
  await expect(toggle).not.toBeChecked();
  await expect(pageCode).toHaveCount(0);
  await expect(properties.getByRole("button", { name: "Delete this page" })).toBeVisible();
});

test("L14 the left sidebar lists every type under Elements, and the saved widgets under Widgets", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Close and go to the blank canvas" }).click();
  const sidebar = page.getByRole("complementary", { name: "Workspace sidebar" });
  const listed = async (group: string) => {
    await sidebar.getByRole("button", { name: group, exact: true }).click();
    await expect(sidebar.getByText(group === "Elements" ? "Drag one onto the canvas" : /^(No saved widgets yet|Select one to add it|Add a widget|Widgets can be added)/)).toBeVisible();
    const names = await sidebar.getByRole("list", { name: group }).getByRole("button").allInnerTexts();
    if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-${group}.png` });
    await sidebar.getByRole("button", { name: "Back to the sidebar menu" }).click();
    return names;
  };
  expect(await listed("Elements")).toEqual(LIVE_MENU);
  expect(await listed("Widgets")).toEqual([]);

  // A new widget is built from elements and saved. It stays after a reload, and can be deleted.
  await sidebar.getByRole("button", { name: "Widgets", exact: true }).click();
  await sidebar.getByRole("button", { name: "New widget" }).click();
  const dialog = page.getByRole("dialog", { name: "New widget" });
  const save = dialog.getByRole("button", { name: "Save widget" });
  await expect(save).toBeDisabled();
  for (const name of ["Image", "Image"]) await dialog.getByRole("button", { name: `Add ${name}`, exact: true }).click();
  await expect(dialog.getByText(/^Add an element that shows data or text/)).toBeVisible();
  await expect(save).toBeDisabled();
  await dialog.getByRole("button", { name: "Remove Image, number 2" }).click();
  await dialog.getByRole("button", { name: "Add Table", exact: true }).click();
  await dialog.getByRole("button", { name: "Move Table, number 2, up" }).click();
  await dialog.getByRole("textbox", { name: "Title" }).fill("Table and picture");
  await save.click();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await page.getByRole("button", { name: "Close and go to the blank canvas" }).click();
  await sidebar.getByRole("button", { name: "Widgets", exact: true }).click();
  await expect(sidebar.getByRole("button", { name: "Add Table and picture" })).toContainText("Table, Image");
  await sidebar.getByRole("button", { name: "Delete the saved widget Table and picture" }).click();
  await expect(sidebar.getByRole("button", { name: "Add Table and picture" })).toHaveCount(0);
});

test("L15 a widget of several elements is one widget on the canvas, and a saved one can be added again", async ({ page, request }) => {
  await guidedReport(page);
  await expect(page.getByRole("button", { name: /5\.7/ }).first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Preparing your report")).toHaveCount(0);
  const card = page.locator(".react-flow__node").filter({ has: page.locator("[data-element]") });
  await expect(card).toHaveCount(1);
  expect(await card.locator("[data-element]").evaluateAll((all) => all.map((one) => one.getAttribute("data-element")))).toEqual(["kpi", "chart", "narrative"]);

  // A style picked for the chart in it is saved for that element, and the others stay.
  const reportId = await page.evaluate(() => sessionStorage.getItem("atlas.report"));
  type Stored = { pages: { widgets: { type: string; content: { elements: { type: string; content: { chart_type?: string } }[] } }[] }[] };
  const combined = async () =>
    ((await (await request.get(`${API}/reports/${reportId}`)).json()) as Stored).pages.flatMap((p) => p.widgets).filter((w) => w.type === "combined");
  await card.getByRole("group", { name: "Chart type" }).getByRole("button", { name: "Bar" }).click();
  await expect(card.locator(".recharts-bar-rectangle").first()).toBeAttached();
  await expect.poll(async () => (await combined())[0].content.elements.map((one) => one.content.chart_type ?? one.type)).toEqual(["kpi", "bar", "narrative"]);
  if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-combined.png` });

  // A widget saved in the Widgets panel is added to the report as one widget.
  const sidebar = page.getByRole("complementary", { name: "Workspace sidebar" });
  if ((await sidebar.count()) === 0) await page.getByRole("button", { name: /sidebar/i }).first().click();
  await sidebar.getByRole("button", { name: "Widgets", exact: true }).click();
  await sidebar.getByRole("button", { name: "New widget" }).click();
  const dialog = page.getByRole("dialog", { name: "New widget" });
  for (const name of ["Country map", "Stats card"]) await dialog.getByRole("button", { name: `Add ${name}`, exact: true }).click();
  await dialog.getByRole("button", { name: "Save widget" }).click();
  await sidebar.getByRole("button", { name: "Add Country map, Stats card" }).click();
  await expect(card).toHaveCount(2);
  await expect.poll(async () => (await combined()).at(-1)!.content.elements.map((one) => one.type)).toEqual(["map", "kpi"]);
});

test("L16 an element has no title or card, its text is typed in place, and its menu holds the rest", async ({ page, request }) => {
  await guidedReport(page, { widgets: [["Text"], ["Line chart"], ["Key figure", "Line chart"]] });
  await expect(page.getByRole("button", { name: /5\.7/ }).first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Preparing your report")).toHaveCount(0);

  // Two elements with neither, and one widget of two elements with both.
  const nodes = page.locator("#canvas-main .react-flow__node-widget");
  const elements = nodes.filter({ has: page.locator("[data-element-frame]") });
  await expect(elements).toHaveCount(2);
  await expect(elements.locator("h2, header, .widget-card")).toHaveCount(0);
  await expect(nodes.locator(".widget-card h2")).toHaveCount(1);

  // The box of the text is as high as its words, and lower than the widget.
  const text = elements.first();
  const height = async (one: import("@playwright/test").Locator) => one.evaluate((node) => (node as HTMLElement).offsetHeight);
  expect(await height(text)).toBeLessThan(100);
  expect(await height(elements.nth(1))).toBeLessThan(await height(nodes.filter({ has: page.locator(".widget-card") })));
  if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-elements.png` });

  // One click on the words, and they are typed into. The number in them keeps its claim.
  await text.getByText(/GDP growth in Kenya was/).click();
  const field = text.getByRole("textbox", { name: "Text" });
  await expect(field).toBeFocused();
  for (let step = 0; step < 40; step += 1) await page.keyboard.press("ArrowRight");
  await page.keyboard.type(" It slowed in the year after. ".repeat(12).trimEnd());
  if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-typing.png` });
  await page.keyboard.press("Escape");
  await expect(field).toHaveCount(0);
  await expect(text.getByRole("button", { name: /5\.7/ })).toBeVisible();
  const reportId = await page.evaluate(() => sessionStorage.getItem("atlas.report"));
  await expect.poll(async () => JSON.stringify(await (await request.get(`${API}/reports/${reportId}`)).json())).toContain("It slowed in the year after.");
  // The box grew with the words: nothing is cut off and nothing scrolls.
  await expect.poll(() => text.locator("[data-widget-content]").evaluate((box) => box.scrollHeight - box.clientHeight)).toBeLessThanOrEqual(1);

  // Its menu has the font, size and colour, and they hold after a reload.
  await text.getByRole("button", { name: /^Options: / }).click();
  const menu = page.getByRole("dialog", { name: /^Options: / });
  await menu.getByRole("button", { name: "Bold" }).click();
  await menu.getByRole("radio").last().click();
  if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-menu.png` });
  await page.keyboard.press("Escape");
  const weight = () => text.locator("p").first().evaluate((one) => getComputedStyle(one).fontWeight);
  await expect.poll(weight).toBe("700");
  await page.reload();
  await expect(text.locator("p").first()).toBeVisible({ timeout: 15_000 });
  await expect.poll(weight).toBe("700");
});

test.describe("when the API cannot be reached", () => {
  test.use({ allowErrors: true });

  test("L4 the app says so and never falls back to sample data", async ({ page }) => {
    await page.route(`${API}/me`, (route) => route.abort("connectionrefused"));
    await page.goto("/chat");
    await expect(page.getByRole("heading", { name: "Development Data Workbench is currently unavailable" })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Message" })).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText(SAMPLE);

    // Once it answers, Try again lets the person in.
    await page.unroute(`${API}/me`);
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByRole("textbox", { name: "Message" })).toBeVisible();
  });
});

test.describe("when the data call fails on purpose", () => {
  test.use({ allowErrors: true });
  test("L17 the data arrives one indicator at a time, is shown with its values, and is added the way it is chosen", async ({ page }) => {
    const QUERY = "**/data/query";
    const suggested = page.getByRole("region", { name: "Suggested widgets" }).getByRole("listitem");
    const report = reportWidgets(page);
    const status = dataStatus(page);
    const answer = (economies: string[], from: number, to: number) => ({
      series: economies.map((code, at) => ({
        indicator: { database_id: "WB_WDI", id: "WB_WDI_NY_GDP_MKTP_KD_ZG", name: "GDP growth (annual %)" },
        economy: { code, name: code },
        unit: "%",
        points: Array.from({ length: to - from + 1 }, (_, n) => ({ year: from + n, value: at + n + 0.25, claim_id: `clm_${at}_${n}` })),
      })),
      coverage: [], missing: [], citation: null, source_url: null, retrieved_at: "2026-12-20T00:00:00Z", query_id: "qry_1",
    });
    let release = () => {};
    const held = new Promise<void>((done) => (release = done));
    await page.route(QUERY, async (route) => {
      await held;
      await route.fulfill({ json: answer(["KEN", "UGA", "TZA", "RWA"], 2009, 2023) });
    });
    await guidedAnswers(page);
    await expect(status.getByText("0 of 1 indicator received")).toBeVisible();
    // Nobody has to wait for it: the widgets then come from the answers.
    await page.getByRole("button", { name: "Do not wait" }).click();
    await expect(status.getByText("Not fetched")).toBeVisible();
    await expect(suggested).toHaveCount(1);
    await page.getByRole("button", { name: "Try again" }).click();
    release();
    // Four economies over fifteen years: a trend, a comparison and a map, each one widget.
    await expect(status.getByText("60 values for 4 economies, 2009 to 2023")).toBeVisible();
    await expect(suggested).toHaveCount(3);
    await expect(suggested.nth(0)).toContainText("Line chart, Text");
    await expect(suggested.nth(1)).toContainText("Bar chart, Table");
    await expect(suggested.nth(2)).toContainText("Country map, Stats card");

    // A suggested widget is closed until it is opened, and is in the report only when it is added.
    await expect(report).toHaveCount(0);
    await expect(suggested.locator(".recharts-wrapper")).toHaveCount(0);
    await suggested.nth(0).getByRole("button", { name: /^Suggested widget 1/ }).click();
    await expect(suggested.locator(".recharts-wrapper")).toHaveCount(1);
    await page.getByRole("button", { name: "Add Suggested widget 1 to the report" }).click();
    await expect(report).toHaveCount(1);
    await page.getByRole("button", { name: "Remove Suggested widget 1 from the report" }).click();
    await expect(report).toHaveCount(0);

    // The blank widget starts one with nothing in it, which cannot be continued with.
    const form = page.getByRole("region", { name: "Create a widget" });
    await form.getByRole("button", { name: "Create a widget", exact: true }).click();
    await expect(form.getByText("This widget is empty. Add a text, a chart or a map.")).toBeVisible();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "not finished" })).toBeVisible();
    await widgetOption(page, "Widget 1", "Remove");

    // Two widgets made one after the other. The open one is drawn with its values, the other is a line.
    await composeWidget(page, [{ kind: "Stats card" }, { kind: "Text" }]);
    await expect(report.nth(0).getByText("14.25").first()).toBeVisible();
    await expect(form.getByText(/filled in when the report is generated/)).toHaveCount(1);
    await composeWidget(page, [{ kind: "Table" }]);
    await expect(report).toHaveCount(2);
    await expect(report.nth(0)).toContainText("Stats card, Text");
    await expect(report.nth(0).getByRole("combobox")).toHaveCount(0);
    // A change counts at once.
    await report.nth(1).getByRole("combobox", { name: "Show element 1 as" }).selectOption({ label: "Bar chart" });
    await expect(report.nth(1).locator(".recharts-wrapper")).toHaveCount(1);
    await report.nth(1).getByRole("button", { name: "Add an element" }).click();
    await page.getByRole("menuitem", { name: "Text", exact: true }).click();
    await report.nth(1).getByRole("button", { name: "Close Widget 2" }).click();
    await expect(report.nth(1)).toContainText("Bar chart, Text");
    await widgetOption(page, "Widget 1", "Move down");
    await expect(report.nth(0)).toContainText("Bar chart, Text");
    await widgetOption(page, "Widget 2", "Remove");
    await widgetOption(page, "Widget 1", "Remove");
    await expect(report).toHaveCount(0);

    // No data at all: no widget is suggested.
    await page.unroute(QUERY);
    await page.route(QUERY, (route) => route.fulfill({ json: answer([], 2021, 2023) }));
    await guidedAnswers(page);
    await expect(status.getByText(/^Data360 has no values for this indicator/)).toBeVisible();
    await expect(suggested).toHaveCount(0);

    // The source gives no answer: the widgets come from the answers, with no value shown.
    await page.unroute(QUERY);
    await page.route(QUERY, (route) => route.fulfill({ status: 503, json: { status: 503, code: "source_unavailable" } }));
    await guidedAnswers(page);
    await expect(status.getByText(/^The values could not be fetched\./)).toBeVisible();
    await expect(suggested).toHaveCount(1);
  });
});

test("L19 an element dragged onto a widget goes above or below what is there, and Properties lists the elements", async ({ page, request }) => {
  await guidedReport(page, { widgets: [["Line chart"]] });
  await expect(page.getByText("Preparing your report")).toHaveCount(0);
  const chart = page.locator(".react-flow__node").filter({ has: page.locator(".recharts-wrapper") });
  await expect(chart).toHaveCount(1);
  const reportId = await page.evaluate(() => sessionStorage.getItem("atlas.report"));
  type Stored = { pages: { widgets: { type: string; content: { elements?: { type: string; beside?: boolean }[] } }[] }[] };
  const widgets = async () => ((await (await request.get(`${API}/reports/${reportId}`)).json()) as Stored).pages.flatMap((p) => p.widgets);
  const shape = async () => (await widgets()).map((w) => w.content.elements?.map((one) => `${one.type}${one.beside ? " beside" : ""}`) ?? w.type);

  // A text dropped on the top of the chart goes above it, in the same widget. Even at its right edge: no side by side for now.
  const sidebar = page.getByRole("complementary", { name: "Workspace sidebar" });
  if ((await sidebar.count()) === 0) await page.getByRole("button", { name: /sidebar/i }).first().click();
  await sidebar.getByRole("button", { name: "Elements", exact: true }).click();
  const box = (await chart.boundingBox())!;
  await sidebar.getByRole("listitem").filter({ hasText: /^Text$/ })
    .dragTo(chart, { targetPosition: { x: box.width - 12, y: box.height * 0.3 } });
  await expect.poll(shape).toEqual([["narrative", "chart"]]);
  const card = page.locator(".react-flow__node").filter({ has: page.locator("[data-element]") });
  await expect(card).toHaveCount(1);
  await expect(card.locator('[data-element="narrative"]')).toContainText("No text yet");
  const [above, below] = await card.locator("[data-element]").evaluateAll((all) => all.map((one) => one.getBoundingClientRect().top));
  expect(below).toBeGreaterThan(above);

  // Properties lists the title, each element and the source. There is no description.
  await card.click({ position: { x: 20, y: 12 } });
  const list = page.getByRole("list", { name: /^Sections of / });
  await expect(list.getByRole("listitem")).toHaveText(["1Title", "2Text", "3Line chart", "4Source"].map((one) => new RegExp(`^${one}`)));
  await expect(page.getByLabel("Description")).toHaveCount(0);
  if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-elements.png` });

  // Without dragging: Add an element puts it under the others; the arrows and the bin move and remove one.
  await page.getByLabel("Add an element").selectOption("Key figure");
  await expect.poll(shape).toEqual([["narrative", "chart", "kpi"]]);
  await list.getByRole("button", { name: "Move element 3, Key figure up" }).click();
  await expect.poll(shape).toEqual([["narrative", "kpi", "chart"]]);
  await list.getByRole("button", { name: "Remove element 1, Text" }).click();
  await expect.poll(shape).toEqual([["kpi", "chart"]]);
  await expect(card.locator("[data-element]")).toHaveCount(2);
});

test("L20 an element picked inside a widget has its own properties, and the widget still resizes", async ({ page, request }) => {
  await guidedReport(page, { widgets: [["Text", "Line chart"]] });
  await expect(page.getByText("Preparing your report")).toHaveCount(0);
  const card = page.locator(".react-flow__node").filter({ has: page.locator("[data-element]") });
  await expect(card).toHaveCount(1);
  const reportId = await page.evaluate(() => sessionStorage.getItem("atlas.report"));
  type Stored = { pages: { widgets: { id: string; layout: { height_px?: number } | null; width: string; content: { elements: { type: string; content: { chart_type?: string } }[] } }[] }[] };
  const widget = async () => ((await (await request.get(`${API}/reports/${reportId}`)).json()) as Stored).pages[0].widgets[0];

  // A click on the chart picks it: an outline on the canvas, and its own properties.
  await card.locator('[data-element="chart"]').click({ position: { x: 40, y: 120 } });
  await expect(card.locator("[data-picked]")).toHaveAttribute("data-element", "chart");
  const element = page.getByRole("complementary", { name: "Properties of Line chart" });
  await expect(element).toContainText("Element 2 of 2 in");
  if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-element.png` });

  // Another chart style keeps the data; another kind is a new element in its place.
  await element.getByLabel("Change visual").selectOption("Bar chart");
  await expect(card.locator(".recharts-bar-rectangle").first()).toBeAttached();
  await expect.poll(async () => (await widget()).content.elements[1].content.chart_type).toBe("bar");
  await page.getByRole("complementary", { name: "Properties of Bar chart" }).getByLabel("Change visual").selectOption("Table");
  await expect.poll(async () => (await widget()).content.elements.map((one) => one.type)).toEqual(["narrative", "table"]);

  // The text is picked from its row in the widget's Sections, the keyboard way, and written in its own properties.
  await page.getByRole("complementary", { name: "Properties of Table" }).getByRole("button", { name: "Whole widget" }).click();
  await page.getByRole("button", { name: "Edit element 1, Text" }).click();
  const text = page.getByRole("complementary", { name: "Properties of Text" });
  await text.getByLabel("Text", { exact: true }).fill("Growth slowed after 2021.");
  await expect(card.locator('[data-element="narrative"]')).toContainText("Growth slowed after 2021.");

  // Back to the whole widget: it resizes as before.
  await text.getByRole("button", { name: "Whole widget" }).click();
  await expect(page.getByRole("list", { name: /^Sections of / })).toBeVisible();
  await page.getByRole("radio", { name: "Large", exact: true }).click();
  await expect.poll(async () => (await widget()).width).toBe("full");
});

test("L21 a widget pulled down grows to the bottom of its page, and what no longer fits goes to the next page", async ({ page, request }) => {
  await guidedReport(page, { widgets: [["Line chart"], ["Table"], ["Key figure"]] });
  await expect(page.getByText("Preparing your report")).toHaveCount(0);
  const reportId = await page.evaluate(() => sessionStorage.getItem("atlas.report"));
  type Stored = { pages: { widgets: { type: string; layout: { height_px?: number } | null }[] }[] };
  const stored = async () => (await (await request.get(`${API}/reports/${reportId}`)).json()) as Stored;
  const chart = page.locator(".react-flow__node").filter({ has: page.locator(".recharts-wrapper") });
  await expect(page.getByRole("button", { name: /5\.7/ }).first()).toBeVisible({ timeout: 15_000 });
  expect((await stored()).pages.map((one) => one.widgets.length)).toEqual([3]);

  // Dragged far past the page: it stops at the bottom of the page, the full height of a vertical page.
  await chart.click({ position: { x: 30, y: 12 } });
  await page.waitForTimeout(400);
  const handle = chart.locator('[data-axis="s"]');
  const box = (await handle.boundingBox())!;
  const { mouse } = page;
  await mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await mouse.down();
  for (let step = 1; step <= 12; step += 1) await mouse.move(box.x + box.width / 2, box.y + box.height / 2 + step * 120);
  await mouse.up();

  // The table beside it stays on its row. The key figure under them no longer fits: the API gets a second page for it.
  await expect.poll(async () => (await stored()).pages.map((one) => one.widgets.map((w) => w.type))).toEqual([["chart", "table"], ["kpi"]]);
  await expect.poll(async () => (await stored()).pages[0].widgets[0].layout?.height_px).toBe(3 * 380 + 2 * 24);
  await expect(page.getByText("Page 2", { exact: true })).toBeVisible();
  if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-tall.png` });

  // Made lower again, the next page's widgets come back up.
  await page.getByLabel("Height", { exact: true }).fill("380");
  await page.getByLabel("Height", { exact: true }).press("Enter");
  await expect.poll(async () => (await stored()).pages.filter((one) => one.widgets.length > 0).map((one) => one.widgets.length)).toEqual([3]);
});

test("L18 every indicator of the request has its own data, and one widget can mix them", async ({ page, request }) => {
  await page.route("**/lookup/indicators?*", (route) => {
    const q = new URL(route.request().url()).searchParams.get("q") ?? "";
    return route.fulfill({ json: [{ database: { id: "WB_WDI", name: "WDI" }, id: `WB_WDI_${q.replace(/\W/g, "_")}`, name: q, periodicity: "Annual", years: "1961-2024", available: true }] });
  });
  await page.goto("/guided");
  await page.getByRole("textbox", { name: "What topics should the report address?" }).fill("How have GDP growth and inflation changed in Kenya from 2019 to 2023?");
  const next = page.getByRole("button", { name: "Continue" });
  for (const step of ["reader", "scope", "sources", "widgets"]) {
    if (step === "scope") await page.getByText("Policymakers", { exact: true }).click();
    await next.click();
    await expect(page).toHaveURL(new RegExp(`step=${step}$`));
  }
  await expect(dataStatus(page).getByRole("listitem")).toHaveText([/^GDP growth5 values for 1 economy, 2019 to 2023/, /^Inflation5 values for 1 economy, 2019 to 2023/]);
  const suggested = page.getByRole("region", { name: "Suggested widgets" }).getByRole("listitem");
  await expect(suggested.nth(0)).toContainText("GDP growth");
  await expect(suggested.nth(1)).toContainText("Inflation");

  await composeWidget(page, [{ kind: "Line chart", indicator: "GDP growth" }, { kind: "Table", indicator: "Inflation" }]);
  await page.getByRole("button", { name: "Close Widget 1" }).click();
  await expect(reportWidgets(page)).toContainText("GDP growth, InflationLine chart, Table");
  await next.click();
  const preview = page.getByRole("region", { name: "Preview" });
  await expect(preview.locator(".recharts-wrapper")).toHaveCount(1);
  await expect(preview.getByText("Inflation", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Build the report" }).click();
  await expect(page.getByText("Preparing your report")).toBeVisible();
  const intake = (await (await request.get(`${API}/__sent`)).json()).at(-1);
  const [{ widgets: [sent] }] = intake.pages;
  expect(sent.indicator.id).toBe("WB_WDI_GDP_growth");
  // Only the element that shows another indicator than the widget names it.
  expect(sent.elements.map((one: { type: string; indicator?: { id: string } }) => [one.type, one.indicator?.id])).toEqual([["chart", undefined], ["table", "WB_WDI_Inflation"]]);
});

test("L22 what is typed is corrected, a role of one's own is asked for, and a period can have months", async ({ page, request }) => {
  await page.goto("/guided");
  const box = page.getByRole("textbox", { name: "What topics should the report address?" });
  await box.fill("GDP growth in Kenia from March 2021 to June 2023");
  const next = page.getByRole("button", { name: "Continue" });
  await next.click();
  await expect(page).toHaveURL(/step=reader$/);
  // Shown, and undone with one press.
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(box).toHaveValue("GDP growth in Kenya from March 2021 to June 2023");
  await next.click();
  await page.getByRole("group", { name: "In which role are you writing?" }).getByText("Custom", { exact: true }).click();
  await next.click();
  await expect(page.getByRole("alert").filter({ hasText: "Describe your role" })).toBeVisible();
  await page.getByRole("textbox", { name: "Describe your role" }).fill("Budget officer");
  await next.click();
  await expect(page.getByRole("alert").filter({ hasText: "Select an audience" })).toBeVisible();
  await page.getByRole("group", { name: "Who is the intended audience?" }).getByText("Custom", { exact: true }).click();
  await page.getByRole("textbox", { name: "Describe the audience" }).fill("Budget committee");
  await next.click();
  await expect(page).toHaveURL(/step=scope$/);
  await expect(page.getByRole("button", { name: /March 2021 to June 2023/ })).toBeVisible();
  for (const step of ["sources", "widgets"]) {
    await next.click();
    await expect(page).toHaveURL(new RegExp(`step=${step}$`));
  }
  await page.getByRole("button", { name: "Add Suggested widget 1 to the report" }).click();
  await next.click();
  await page.getByRole("button", { name: "Build the report" }).click();
  await expect(page.getByText("Your report is ready: 1 widget on 1 page.")).toBeVisible({ timeout: 15_000 });
  const intake = (await (await request.get(`${API}/__sent`)).json()).at(-1);
  expect(intake.role).toBe("Budget officer");
  expect(intake.audience).toBe("Budget committee");
  // Not set by the person, so the usual ones.
  expect([intake.tone, intake.length]).toEqual(["Analytical", "medium"]);
  expect(intake.period).toEqual({ from: 2021, to: 2023, from_month: 3, to_month: 6 });
});

test("L23 a guided report opens its chat, which lists the steps and changes the report once applied", async ({ page, request }) => {
  await guidedReport(page);
  // The phases on the canvas and the calls in the chat are those the API recorded.
  await expect(page.getByRole("list", { name: "Steps of the report" })).toContainText("Fetch the data from Data360");
  await expect(page.getByRole("list", { name: "Steps so far" })).toContainText("Get the values");
  await expect(page.getByText("Your report is ready: 1 widget on 1 page.")).toBeVisible({ timeout: 15_000 });
  // The model by its short name, not the ID its host gives it.
  await expect(page.getByText(/· Claude 4\.5$/)).toBeVisible();
  await page.getByText("3 steps, 1 call to Data360").click();
  await expect(page.getByRole("list", { name: "Steps so far" })).toContainText("3 values");

  await page.getByRole("button", { name: "Rename the report to Growth in Kenya" }).click();
  const proposed = page.getByRole("region", { name: "Proposed changes" });
  await expect(proposed).toContainText("Rename the report to Growth in Kenya");
  const id = await page.evaluate(() => sessionStorage.getItem("atlas.report"));
  const title = async () => (await (await request.get(`${API}/reports/${id}`)).json()).title;
  expect(await title()).not.toBe("Growth in Kenya");
  await proposed.getByRole("button", { name: "Apply" }).click();
  await expect(proposed.getByRole("button", { name: "Applied" })).toBeDisabled();
  expect(await title()).toBe("Growth in Kenya");
});

test("L26 each answer of the guided report is checked before the next step", async ({ page }) => {
  await page.goto("/guided");
  const box = page.getByRole("textbox", { name: "What topics should the report address?" });
  const next = page.getByRole("button", { name: "Continue" });
  const alert = (text: string) => page.getByRole("alert").filter({ hasText: text });
  await box.fill("12345 ???");
  await next.click();
  await expect(alert("Describe the report in a few words")).toBeVisible();
  await expect(box).toBeFocused();
  // The model says that a request is not one for a data report.
  await box.fill("Write a poem about my cat");
  await next.click();
  await expect(alert("This does not describe a data report")).toBeVisible();
  await expect(box).toBeFocused();
  await expect(page).not.toHaveURL(/step=reader/);
  await next.click();
  await expect(alert("This does not describe a data report")).toBeVisible();
  await box.fill("x".repeat(1200));
  await expect(page.getByText("1,000 of 1,000 characters")).toBeVisible();

  await box.fill("Compare the economy over the last ten years");
  await next.click();
  await expect(page).toHaveURL(/step=reader$/);
  await page.getByText("Investors", { exact: true }).click();
  await next.click();
  await expect(page).toHaveURL(/step=scope$/);
  await next.click();
  await expect(alert("Select at least one economy")).toBeVisible();
  await page.locator("#guided-economies").click();
  await page.getByRole("searchbox", { name: "Search economies" }).fill("Kenya");
  await page.getByText("Kenya", { exact: true }).click();
  await page.keyboard.press("Escape");
  await next.click();
  await expect(alert("requires two or more economies")).toBeVisible();
});

test("L27 the type of report follows the topic, and a type picked by hand holds for its topic only", async ({ page }) => {
  await page.goto("/guided");
  const box = page.getByRole("textbox", { name: "What topics should the report address?" });
  const type = (name: string) => page.getByRole("radio", { name: new RegExp(`^${name}`) });
  await box.fill("Inflation in Kenya");
  await expect(type("Country profile")).toBeChecked();
  await box.fill("Compare inflation in Kenya and Uganda");
  await expect(type("Comparative analysis")).toBeChecked();
  // A topic that names no economy is a theme.
  await box.fill("The effect of remittances on household welfare");
  await expect(type("Thematic brief")).toBeChecked();

  await page.getByText("Comparative analysis", { exact: true }).click();
  await box.fill("The effects of remittances on household welfare");
  await expect(type("Comparative analysis")).toBeChecked();
  await box.fill("School enrolment of girls in rural areas");
  await expect(type("Thematic brief")).toBeChecked();
  await box.fill("Inflation in Kenya");
  await page.getByText("Thematic brief", { exact: true }).click();
  await box.fill("Inflation in Kenya, for the board");
  await expect(type("Thematic brief")).toBeChecked();
  await box.fill("Inflation in Uganda, for the board");
  await expect(type("Country profile")).toBeChecked();
});

test("L28 the request can be changed in words in the Widgets step, and the change undone", async ({ page }) => {
  await guidedAnswers(page);
  const box = page.getByRole("textbox", { name: "Change your request" });
  const section = page.getByRole("region", { name: "Your request" });
  await expect(section).toContainText("How has GDP growth in Kenya changed?");
  await box.fill("Add a map, cover Uganda and use 2010 to 2022");
  await box.press("Enter");
  await expect(section).toContainText("Changed as asked.");
  await expect(section).toContainText("Kenya, Uganda · 2010 to 2022");
  await expect(reportWidgets(page)).toHaveCount(1);
  await expect(reportWidgets(page)).toContainText("Country map");
  await expect(box).toHaveValue("");
  await section.getByRole("button", { name: "Undo" }).click();
  await expect(section).toContainText("Kenya · 2021 to 2023");
  await expect(reportWidgets(page)).toHaveCount(0);
  // Words that change nothing stay, with what to type instead.
  await box.fill("Make it nicer");
  await section.getByRole("button", { name: "Apply the change" }).click();
  await expect(section).toContainText("Name a widget to change.");
  await expect(box).toHaveValue("Make it nicer");
});

test("L29 a template is one widget, configured before it is added", async ({ page, request }) => {
  await guidedReport(page);
  await expect(page.getByRole("button", { name: /5\.7/ }).first()).toBeVisible({ timeout: 15_000 });
  const sidebar = page.getByRole("complementary", { name: "Workspace sidebar" });
  if ((await sidebar.count()) === 0) await page.getByRole("button", { name: /sidebar/i }).first().click();
  // The chat is open in the sidebar after a guided report.
  await sidebar.getByRole("button", { name: "Back to the sidebar menu" }).click();
  await sidebar.getByRole("button", { name: "Templates", exact: true }).click();
  await sidebar.getByRole("button", { name: /^Comparison of economies/ }).click();
  const dialog = page.getByRole("dialog", { name: "Comparison of economies" });
  await dialog.getByRole("textbox", { name: "Title" }).fill("Growth compared");
  await dialog.getByRole("combobox", { name: "Show element 1 as" }).selectOption({ label: "Line chart" });
  await expect(dialog.getByRole("combobox", { name: "Indicator of element 1" })).toBeVisible();
  if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-template.png` });
  await dialog.getByRole("button", { name: "Add to report" }).click();
  const id = await page.evaluate(() => sessionStorage.getItem("atlas.report"));
  type Stored = { pages: { widgets: { title: string; plan: { elements?: { type: string; chart_type?: string }[] } | null }[] }[] };
  const last = async () => ((await (await request.get(`${API}/reports/${id}`)).json()) as Stored).pages.flatMap((p) => p.widgets).at(-1)!;
  await expect.poll(async () => (await last()).title).toBe("Growth compared");
  expect((await last()).plan?.elements).toMatchObject([{ type: "chart", chart_type: "line" }, { type: "narrative" }]);
});

test("L30 a widget asked for in the chat holds its elements, and the send button is an arrow", async ({ page }) => {
  await page.goto("/chat");
  await page.getByRole("textbox", { name: "Message" }).fill("Show a map and a table of inflation in Kenya and Uganda, 2019 to 2021");
  const send = page.getByRole("button", { name: "Send", exact: true });
  await expect(send).toHaveText("");
  await send.click();
  const card = page.locator('[data-answer-widget="live-combined"]');
  await expect(card).toHaveCount(1);
  expect(await card.locator("[data-element]").evaluateAll((all) => all.map((one) => one.getAttribute("data-element")))).toEqual(["map", "table"]);
  if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-chat.png` });
});
