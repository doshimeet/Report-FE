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
  const waiting = page.locator('[data-robot="working"]');
  await expect(waiting).toBeVisible();
  expect(Math.abs((await top()) - start)).toBeLessThan(2);
  // The starting points are gone, though their place is kept.
  await expect(page.getByText("Compare regions")).toBeHidden();
  // The line is drawn again when the API has taken the message, so it is measured until it is there.
  await expect(async () => {
    const line = (await waiting.boundingBox())!;
    expect(start - (line.y + line.height)).toBeLessThan(80);
  }).toPass({ timeout: 5_000 });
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
  // Add to report lets the person select widgets, then adds them.
  const add = page.getByRole("button", { name: "Add to report", exact: true });
  const bar = page.getByRole("checkbox", { name: /bar chart/ });
  await add.click();
  await expect(add).toBeDisabled();
  await bar.press("Escape");
  await expect(bar).toHaveCount(0);
  await add.click();
  await bar.click();
  await expect(bar).toBeChecked();
  await expect(page.getByText("1 selected")).toBeVisible();
  if (process.env.SHOT_SELECT) await page.screenshot({ path: process.env.SHOT_SELECT });
  const first = sent();
  await add.click();
  const made = await first;
  expect(made.url()).toContain("/reports/new/");
  expect(made.status()).toBe(201);
  await expect(page.getByText(/^1 of 2 added to “/)).toBeVisible();
  await expect(page.getByRole("button", { name: "View report" }).first()).toBeVisible();
  if (process.env.SHOT_ADD) await page.screenshot({ path: process.env.SHOT_ADD });

  // The new report is a draft and open now, so the next widget can go into it.
  const second = sent();
  await add.click();
  await page.getByRole("checkbox", { name: /line chart/ }).click();
  await add.click();
  const choice = page.getByRole("menuitem").first();
  if (await choice.isVisible().catch(() => false)) await choice.click();
  const into = await second;
  expect(into.status()).toBe(201);
  expect(into.url()).not.toContain("/reports/new/");
});

test("L9 the top bar's Workspace opens the chat, where it is Canvas, and the guided approach is offered where a report starts", async ({ page }) => {
  await page.goto("/reports");
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link")).toHaveText(["Reports", "Workspace"]);
  await expect(page.getByRole("link", { name: "Guided approach" })).toHaveAttribute("href", "/guided");
  await expect(page.getByRole("button", { name: "Menu", exact: true })).toHaveCount(0);
  await nav.getByRole("link", { name: "Workspace" }).click();
  await expect(page).toHaveURL(/\/chat/);
  await expect(nav.getByRole("link")).toHaveText(["Reports", "Canvas"]);
  await expect(page.getByRole("link", { name: "Try the guided approach" })).toHaveAttribute("href", "/guided");
  await nav.getByRole("link", { name: "Canvas" }).click();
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

/** Opens a tab of the canvas's sidebar. The open one is left as it is: pressed again, it would close. */
async function openTab(page: import("@playwright/test").Page, name: string) {
  const tab = page.getByRole("navigation", { name: "Sidebar tabs" }).getByRole("button", { name, exact: true });
  if ((await tab.getAttribute("aria-expanded")) === "false") await tab.click();
  await expect(tab).toHaveAttribute("aria-expanded", "true");
}

/** The properties of what is selected, which only its tab at the right edge opens. */
async function openProperties(page: import("@playwright/test").Page) {
  await page.getByRole("button", { name: /^Open the properties of / }).click();
  await expect(page.locator("[data-properties]")).toBeVisible();
}

/** Creates one widget in the Widgets step: the blank one is pressed, then each element is added from its menu. */
async function composeWidget(page: import("@playwright/test").Page, elements: { type: string; indicator?: string }[]) {
  const form = page.getByRole("region", { name: "Create a widget" });
  await form.getByRole("button", { name: "Create a widget", exact: true }).click();
  for (const [at, { type: kind, indicator }] of elements.entries()) {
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
async function guidedReport(page: import("@playwright/test").Page, { freeform = false, sections = true, widgets }: { freeform?: boolean; sections?: boolean; widgets?: string[][] } = {}) {
  await guidedAnswers(page);
  const next = page.getByRole("button", { name: "Continue" });
  await expect(dataStatus(page).getByText(/^3 values for 1 economy, 2021 to 2023/)).toBeVisible();
  // Nothing is in the report until it is added.
  await next.click();
  await expect(page.getByRole("alert").filter({ hasText: "Add at least one widget." })).toBeVisible();
  if (widgets) for (const elements of widgets) await composeWidget(page, elements.map((kind) => ({ type: kind })));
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
  // Without the sections that are suggested, the report holds its widgets alone.
  if (!sections) await page.getByText("Widgets only", { exact: true }).click();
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
    [{ type: "kpi", figures: "one" }, { type: "chart", chart_type: "line" }, { type: "table" }],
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
  await guidedReport(page, { sections: false, widgets: [["Line chart"], ["Table"]] });
  await expect(page.getByRole("button", { name: /5\.7/ }).first()).toBeVisible({ timeout: 15_000 });

  // A chart switches between the five chart styles the API offers, drawn by the designed chart.
  // An element has no controls on it but its menu.
  await expect(page.getByRole("group", { name: "Chart type" })).toHaveCount(0);
  const openMenu = () => page.getByRole("button", { name: /^Options: / }).first().click();
  await openMenu();
  const menu = page.getByRole("dialog", { name: /^Options: / });
  await menu.getByRole("button", { name: "Properties", exact: true }).click();
  const styles = page.locator("[data-properties]").getByRole("group", { name: "Chart type" });
  for (const name of ["Line", "Bar", "Area", "Pie", "Scatter"]) await expect(styles.getByRole("button", { name })).toBeVisible();
  await styles.getByRole("button", { name: "Pie" }).click();
  await expect(styles.getByRole("button", { name: "Pie" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".recharts-pie").first()).toBeAttached();
  await page.getByRole("button", { name: "Close the properties" }).click();

  // Calculate in the menu opens the statistics of its values in Properties: 7.6, 4.8 and 5.7 in the mock API.
  await openMenu();
  await menu.getByRole("button", { name: "Calculate", exact: true }).click();
  const calculate = page.locator("[data-properties]").getByRole("region", { name: "Calculate" });
  const calculation = calculate.getByRole("combobox", { name: "Calculation" });
  await expect(calculation).toBeFocused();
  await calculation.selectOption("Summary");
  const summary = calculate.getByRole("table", { name: /^Statistics for/ });
  await expect(summary.getByRole("row", { name: /^Mean/ })).toContainText("6.03");
  await expect(summary.getByRole("row", { name: /^Median/ })).toContainText("5.7");
  await expect(summary.getByRole("row", { name: /^Standard deviation/ })).toContainText("1.43");
  await expect(summary.getByRole("row", { name: /^Minimum/ })).toContainText("4.8 (2022)");
  await expect(summary.getByRole("row", { name: /^Trend per year/ })).toContainText("-0.95");
  await expect(calculate.getByText("These figures are not verified against the source.")).toBeVisible();
  if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-calculate.png` });
  await calculation.selectOption("Box plot");
  await expect(calculate.getByText(/^Too few values for a box plot/)).toBeVisible();

  // The widget shows a result only once it is put there.
  await calculation.selectOption("Summary");
  const onCanvas = page.locator(".react-flow__node").getByRole("table", { name: /^Statistics for/ });
  await expect(onCanvas).toHaveCount(0);
  await calculate.getByRole("button", { name: "Show in the widget" }).click();
  await expect(onCanvas).toHaveCount(1);
  await calculate.getByRole("button", { name: "Remove from the widget" }).click();
  await expect(onCanvas).toHaveCount(0);
  await calculation.selectOption("None");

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
  const toggle = page.locator("[data-properties]").getByRole("switch", { name: "Dev mode" });
  const properties = page.locator("[data-properties]");
  const widgetCode = properties.getByRole("textbox", { name: "Widget JSON" });
  const pageCode = properties.getByRole("textbox", { name: "Page JSON" });
  const apply = properties.getByRole("button", { name: "Apply changes" });
  const edit = properties.getByRole("button", { name: "Edit", exact: true });
  const discard = properties.getByRole("button", { name: "Discard changes" });

  type Widget = {
    entity_type: string; widget_instance_id: string; type: string; title: string; size: string;
    visual: string; template: string | null; legend: string[] | null;
    content: { api: { id: string; title: string; content: { chart_type?: string; series?: { points: { display: string }[] }[] } } };
  };
  type Page = { id: string; entity_type: string; sections: { widgets: Widget[] }[] };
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
  await expect(toggle).toHaveCount(0);
  await openProperties(page);
  await expect(toggle).not.toBeChecked();
  await expect(properties.locator(".json-tree")).toHaveCount(0);
  await toggle.click();
  await expect(toggle).toBeChecked();
  const tree = properties.locator(".json-tree");
  await expect(tree).toBeVisible();
  await page.getByRole("button", { name: "Collapse all" }).click();
  await expect(tree.locator("details[open]")).toHaveCount(0);
  await page.getByRole("button", { name: "Expand all" }).click();
  await expect(tree.locator("details:not([open])")).toHaveCount(0);
  await edit.click();
  expect(await readPage()).toMatchObject({ id: expect.stringMatching(/^pag_/), entity_type: "page" });
  if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-page.png` });

  // A widget: Dev mode stays on, and shows that widget alone.
  const card = page.locator(".react-flow__node").filter({ has: page.locator(".recharts-wrapper") }).first();
  const id = (await card.getAttribute("data-id"))!;
  const chart = page.locator(`.react-flow__node[data-id="${id}"]`);
  const style = async (name: string) => {
    // The styles are in the properties, which Dev mode stands in for while it is on.
    await toggle.click();
    await properties.getByRole("group", { name: "Chart type" }).getByRole("button", { name }).click();
    await toggle.click();
    // Dev mode opens on the tree.
    await edit.click();
  };
  await select(chart);
  await expect(toggle).toBeChecked();
  await expect(pageCode).toHaveCount(0);
  await expect(widgetCode).toBeVisible();
  expect(await readWidget()).toMatchObject({ entity_type: "widget", type: "chart", content: { api: { id } } });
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
  await toggle.click();
  await expect(toggle).not.toBeChecked();
  await expect(pageCode).toHaveCount(0);
  await expect(properties.getByRole("button", { name: "Delete this page" })).toBeVisible();
});

test("L14 the left sidebar lists every type under Elements, and the saved widgets under Widgets", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Close and go to the blank canvas" }).click();
  const sidebar = page.getByRole("complementary", { name: "Canvas sidebar" });
  const listed = async (group: string) => {
    await openTab(page, group);
    await expect(sidebar.getByText(group === "Elements" ? "Drag one onto the canvas" : /^(No saved widgets yet|Select one to add it|Add a widget|Widgets can be added)/)).toBeVisible();
    const names = await sidebar.getByRole("list", { name: group }).getByRole("button").allInnerTexts();
    if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-${group}.png` });
    return names;
  };
  expect(await listed("Elements")).toEqual(LIVE_MENU);
  expect(await listed("Widgets")).toEqual([]);

  // A new widget is built from elements and saved. It stays after a reload, and can be deleted.
  await openTab(page, "Widgets");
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
  await openTab(page, "Widgets");
  await expect(sidebar.getByRole("button", { name: "Add Table and picture" })).toBeVisible();
  await expect(sidebar.getByText("Table, Image", { exact: true })).toBeVisible();
  await sidebar.getByRole("button", { name: "Delete the saved widget Table and picture" }).click();
  await expect(sidebar.getByRole("button", { name: "Add Table and picture" })).toHaveCount(0);
});

test("L15 a widget of several elements is one widget on the canvas, and a saved one can be added again", async ({ page, request }) => {
  await guidedReport(page);
  await expect(page.getByRole("button", { name: /5\.7/ }).first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Preparing your report")).toHaveCount(0);
  const card = page.locator(".react-flow__node").filter({ has: page.locator("[data-element]") });
  await expect(card).toHaveCount(1);
  expect(await card.locator("[data-element]").evaluateAll((all) => all.map((one) => one.getAttribute("data-element")))).toEqual(["kpi", "chart", "table"]);

  // A style picked for the chart in it is saved for that element, and the others stay.
  const reportId = await page.evaluate(() => sessionStorage.getItem("atlas.report"));
  type Stored = { pages: { widgets: { type: string; content: { elements: { type: string; content: { chart_type?: string } }[] } }[] }[] };
  const combined = async () =>
    ((await (await request.get(`${API}/reports/${reportId}`)).json()) as Stored).pages.flatMap((p) => p.widgets).filter((w) => w.type === "combined");
  await card.locator('[data-element="chart"]').click({ position: { x: 40, y: 120 } });
  await openProperties(page);
  await page.getByRole("complementary", { name: "Properties of Line chart" }).getByLabel("Change visual").selectOption("Bar chart");
  await expect(card.locator(".recharts-bar-rectangle").first()).toBeAttached();
  await expect.poll(async () => (await combined())[0].content.elements.map((one) => one.content.chart_type ?? one.type)).toEqual(["kpi", "bar", "table"]);
  if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-combined.png` });

  // Each chart and table in it has a calculation of its own, whose result copies as a table.
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  const table = card.locator('[data-element="table"]');
  await expect(card.getByRole("button", { name: "Calculate" })).toHaveCount(2);
  await table.getByRole("button", { name: "Calculate" }).click();
  // The settings and the result are in Properties. The widget keeps its table until the result is put there.
  const calculate = page.locator("[data-properties]").getByRole("region", { name: "Calculate" });
  await calculate.getByRole("combobox", { name: "Calculation" }).selectOption("Summary");
  await expect(calculate.getByRole("row", { name: /^Lower quartile/ })).toContainText("5.25");
  const summary = card.getByRole("table", { name: /^Statistics for/ });
  await expect(summary).toHaveCount(0);
  await calculate.getByRole("button", { name: "Copy table" }).click();
  await expect(calculate.getByText("Copied")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied.split("\n").slice(0, 3)).toEqual(["Statistic\tKenya", "Number of values\t3", "Mean\t6.03333333333"]);
  if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-combined-calculate.png` });
  await calculate.getByRole("button", { name: "Show in the widget" }).click();
  await expect(summary).toHaveCount(1);
  await expect(card.locator(".recharts-bar-rectangle").first()).toBeAttached();
  // Another choice changes the widget only when it is updated.
  await calculate.getByRole("combobox", { name: "Calculation" }).selectOption("Average");
  await expect(calculate.getByRole("button", { name: "Update the widget" })).toBeVisible();
  await expect(summary).toHaveCount(1);
  await calculate.getByRole("combobox", { name: "Calculation" }).selectOption("Summary");
  // Its element is the one in Properties, and the calculation follows it when it is moved up.
  const picked = page.locator("[data-properties]").getByRole("region", { name: "Calculate" }).getByRole("combobox", { name: "Calculation" });
  await expect(picked).toHaveValue("summary");
  await page.locator("[data-properties]").getByRole("button", { name: "Move up" }).click();
  await expect.poll(async () => (await combined())[0].content.elements.map((one) => one.type)).toEqual(["kpi", "table", "chart"]);
  await expect(table.getByRole("table", { name: /^Statistics for/ })).toHaveCount(1);
  await expect(card.locator('[data-element="chart"]').getByRole("table", { name: /^Statistics for/ })).toHaveCount(0);
  await calculate.getByRole("button", { name: "Remove from the widget" }).click();
  await expect(summary).toHaveCount(0);

  // A widget saved in the Widgets panel is added to the report as one widget.
  const sidebar = page.getByRole("complementary", { name: "Canvas sidebar" });
  await openTab(page, "Widgets");
  await sidebar.getByRole("button", { name: "New widget" }).click();
  const dialog = page.getByRole("dialog", { name: "New widget" });
  for (const name of ["Country map", "Stats card"]) await dialog.getByRole("button", { name: `Add ${name}`, exact: true }).click();
  await dialog.getByRole("button", { name: "Save widget" }).click();
  await sidebar.getByRole("button", { name: "Add Country map, Stats card" }).click();
  await expect(card).toHaveCount(2);
  await expect.poll(async () => (await combined()).at(-1)!.content.elements.map((one) => one.type)).toEqual(["map", "kpi"]);
});

test("L16 an element has no title or card, its text is typed in place, and its menu holds the rest", async ({ page, request }) => {
  await guidedReport(page, { sections: false, widgets: [["Text"], ["Line chart"], ["Key figure", "Line chart"]] });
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

  // The bar over the canvas has the font, size and colour of the selected text, and they hold after a reload.
  const tools = page.getByRole("toolbar");
  await tools.getByRole("button", { name: "Bold" }).click();
  if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-menu.png` });
  const weight = () => text.locator("p").first().evaluate((one) => getComputedStyle(one).fontWeight);
  await expect.poll(weight).toBe("700");
  await page.reload();
  await expect(text.locator("p").first()).toBeVisible({ timeout: 15_000 });
  await expect.poll(weight).toBe("700");
});

test("L40 every chat is listed and found, also past the first 30", async ({ page, request }) => {
  await request.post(`${API}/__chats`, { data: { count: 65 } });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Close and go to the blank canvas" }).click();
  const sidebar = page.getByRole("complementary", { name: "Canvas sidebar" });
  // The canvas opens on Elements. The chats are in a tab of their own.
  await expect(sidebar.getByRole("button", { name: "New chat" })).toHaveCount(0);
  await openTab(page, "Chats");
  await expect(sidebar.getByText("Old chat 65", { exact: true })).toBeAttached();
  // Each once, with the two there before.
  await expect(sidebar.getByText(/^Old chat \d+$/)).toHaveCount(65);
  await expect(sidebar.getByText(/^Inflation in (Kenya|Uganda)$/)).toHaveCount(2);

  await sidebar.getByRole("button", { name: "Search chats" }).click();
  await sidebar.getByRole("searchbox").fill("Old chat 64");
  await sidebar.getByText("Old chat 64", { exact: true }).click();
  await expect(sidebar.getByText("Question of old chat 64")).toBeVisible();
  // The conversation stays in the Chats tab: another tab and back, and Back returns to the list.
  await openTab(page, "Elements");
  await expect(sidebar.getByText("Question of old chat 64")).toHaveCount(0);
  await openTab(page, "Chats");
  await expect(sidebar.getByText("Question of old chat 64")).toBeVisible();
  await sidebar.getByRole("button", { name: "Back to all chats" }).click();
  // The search is as it was left.
  await expect(sidebar.getByText(/^Old chat \d+$/)).toHaveCount(1);
  await sidebar.getByRole("searchbox").fill("");
  await expect(sidebar.getByText(/^Old chat \d+$/)).toHaveCount(65);
  await sidebar.getByRole("button", { name: "Close Chats" }).click();
  await expect(sidebar.getByRole("button", { name: "Chats", exact: true })).toBeFocused();
  await expect(sidebar.getByText("Old chat 65", { exact: true })).toHaveCount(0);
  // The browser tab carries on with it after a reload, though it is not on the first page.
  await page.goto("/chat");
  await expect(page.getByText("Question of old chat 64")).toBeVisible();
});

test("L41 a reply whose connection drops is asked for again, and one being made carries on after a reload", async ({ page }) => {
  let asked = 0;
  const part = 'event: token\ndata: {"text":"Only the first words "}\n\n';
  await page.route("**/messages/*/events", async (route) => {
    asked += 1;
    // The connection closes in the middle of the reply, and then before anything is heard. Next, the time limit of the stream.
    if (asked === 1) return route.fulfill({ contentType: "text/event-stream", headers: { "Access-Control-Allow-Origin": "*" }, body: part });
    if (asked === 2) return route.fulfill({ contentType: "text/event-stream", headers: { "Access-Control-Allow-Origin": "*" }, body: "" });
    if (asked === 3)
      return route.fulfill({ contentType: "text/event-stream", headers: { "Access-Control-Allow-Origin": "*" }, body: 'event: error\ndata: {"code":"timeout"}\n\n' });
    return route.continue();
  });
  await page.goto("/chat");
  const box = page.getByRole("textbox", { name: "Message" });
  await box.fill("Inflation in Kenya and Uganda, 2019 to 2021");
  await box.press("Enter");
  await expect(page.getByText("Inflation: line chart").first()).toBeVisible({ timeout: 20_000 });
  expect(asked).toBe(4);
  await expect(page.getByText("Only the first words")).toHaveCount(0);
  await expect(page.getByText(/could not be completed|connection was lost/)).toHaveCount(0);

  // The page is loaded again while the next reply is made.
  await page.unroute("**/messages/*/events");
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/messages/*/events", async (route) => {
    await held;
    await route.continue().catch(() => {});
  });
  await box.fill("Inflation in Ghana, 2019 to 2021");
  const wanted = page.waitForRequest("**/messages/*/events");
  await box.press("Enter");
  await wanted;
  const again = page.waitForRequest("**/messages/*/events");
  await page.reload();
  await again;
  release();
  await expect(page.getByText("Inflation: line chart")).not.toHaveCount(0);
  await expect(page.getByRole("button", { name: "Send" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/could not be completed|connection was lost/)).toHaveCount(0);
});

test("L42 the format of a title, the order of the parts and a part taken off are saved with the report", async ({ page, request }) => {
  await guidedReport(page, { sections: false, widgets: [["Key figure", "Line chart"]] });
  await expect(page.getByRole("button", { name: /5\.7/ }).first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Preparing your report")).toHaveCount(0);
  const card = page.locator("#canvas-main .react-flow__node-widget").first();
  const title = card.locator("h2");
  const weight = () => title.evaluate((one) => getComputedStyle(one).fontWeight);
  const size = () => title.evaluate((one) => getComputedStyle(one).fontSize);
  const before = { weight: await weight(), size: await size() };
  await title.click();
  await openProperties(page);
  const properties = page.locator("[data-properties]");
  await properties.getByRole("button", { name: "Format Title" }).click();
  const tools = page.getByRole("toolbar");
  await tools.getByRole("button", { name: "Bold" }).click();
  await tools.getByRole("button", { name: /larger|increase/i }).click();
  await expect.poll(weight).not.toBe(before.weight);
  await expect.poll(size).not.toBe(before.size);
  const chosen = { weight: await weight(), size: await size() };
  await properties.getByRole("button", { name: "Move Source up" }).click();
  await properties.getByRole("button", { name: "Remove Source" }).click();

  const reportId = await page.evaluate(() => sessionStorage.getItem("atlas.report"));
  type Stored = { pages: { widgets: { layout: Record<string, unknown> | null }[] }[] };
  const layout = async () => ((await (await request.get(`${API}/reports/${reportId}`)).json()) as Stored).pages[0].widgets[0].layout;
  await expect.poll(async () => (await layout())?.removed_sections).toEqual(["source"]);
  expect(await layout()).toMatchObject({ sections: ["title", "source", "content"], section_styles: { title: { bold: false } } });

  await page.reload();
  await expect(title).toBeVisible({ timeout: 15_000 });
  await expect.poll(weight).toBe(chosen.weight);
  await expect.poll(size).toBe(chosen.size);
  await expect(card.locator('[data-section="source"]')).toHaveCount(0);

  // Restored, it is saved as shown again, and the format stays.
  await title.click();
  await openProperties(page);
  await properties.getByRole("button", { name: "Restore Source" }).click();
  await expect.poll(async () => (await layout())?.removed_sections ?? null).toBeNull();
  await expect.poll(weight).toBe(chosen.weight);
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
    await expect(suggested).toHaveCount(2);
    await page.getByRole("button", { name: "Try again" }).click();
    release();
    // Four economies over fifteen years: a trend, a comparison, the texts and a map, each one widget.
    await expect(status.getByText("60 values for 4 economies, 2009 to 2023")).toBeVisible();
    await expect(suggested).toHaveCount(4);
    await expect(suggested.nth(0)).toContainText("Stats card, Line chart, Table");
    await expect(suggested.nth(1)).toContainText("Bar chart, Stats card");
    await expect(suggested.nth(2)).toContainText("Text on the findings, Text on the trend, Text on the comparison");
    await expect(suggested.nth(3)).toContainText("Country map, Stats card");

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
    await expect(page.getByRole("alert").filter({ hasText: "Widget 1 is not complete" })).toBeVisible();
    await widgetOption(page, "Widget 1", "Remove");

    // Two widgets made one after the other. The open one is drawn with its values, the other is a line.
    await composeWidget(page, [{ type: "Stats card" }, { type: "Text" }]);
    await expect(report.nth(0).getByText("14.25").first()).toBeVisible();
    await expect(form.getByText(/filled in when the report is generated/)).toHaveCount(1);
    await composeWidget(page, [{ type: "Table" }]);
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
    await expect(suggested).toHaveCount(2);
  });
});

test("L19 an element dragged onto a widget goes above or below what is there, and Properties lists the elements", async ({ page, request }) => {
  await guidedReport(page, { sections: false, widgets: [["Line chart"]] });
  await expect(page.getByText("Preparing your report")).toHaveCount(0);
  const chart = page.locator(".react-flow__node").filter({ has: page.locator(".recharts-wrapper") });
  await expect(chart).toHaveCount(1);
  const reportId = await page.evaluate(() => sessionStorage.getItem("atlas.report"));
  type Stored = { pages: { widgets: { type: string; content: { elements?: { type: string; beside?: boolean }[] } }[] }[] };
  const widgets = async () => ((await (await request.get(`${API}/reports/${reportId}`)).json()) as Stored).pages.flatMap((p) => p.widgets);
  const shape = async () => (await widgets()).map((w) => w.content.elements?.map((one) => `${one.type}${one.beside ? " beside" : ""}`) ?? w.type);

  // A text dropped on the top of the chart goes above it, in the same widget. Even at its right edge: no side by side for now.
  const sidebar = page.getByRole("complementary", { name: "Canvas sidebar" });
  await openTab(page, "Elements");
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
  await openProperties(page);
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
  await guidedReport(page, { sections: false, widgets: [["Text", "Line chart"]] });
  await expect(page.getByText("Preparing your report")).toHaveCount(0);
  const card = page.locator(".react-flow__node").filter({ has: page.locator("[data-element]") });
  await expect(card).toHaveCount(1);
  const reportId = await page.evaluate(() => sessionStorage.getItem("atlas.report"));
  type Stored = { pages: { widgets: { id: string; layout: { height_px?: number } | null; width: string; content: { elements: { type: string; content: { chart_type?: string } }[] } }[] }[] };
  const widget = async () => ((await (await request.get(`${API}/reports/${reportId}`)).json()) as Stored).pages[0].widgets[0];

  // A click on the chart picks it: an outline on the canvas, and its own properties.
  await card.locator('[data-element="chart"]').click({ position: { x: 40, y: 120 } });
  await expect(card.locator("[data-picked]")).toHaveAttribute("data-element", "chart");
  await openProperties(page);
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
  await page.getByRole("group", { name: "Size", exact: true }).getByRole("button", { name: "Large", exact: true }).click();
  await expect.poll(async () => (await widget()).width).toBe("full");
});

test("L21 a widget pulled down grows to the bottom of its page, and what no longer fits goes to the next page", async ({ page, request }) => {
  await guidedReport(page, { sections: false, widgets: [["Line chart"], ["Table"], ["Key figure"]] });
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

  // The table beside it stays on its row. The key figure under them no longer fits, so it runs on to a second page.
  await expect.poll(async () => (await stored()).pages[0].widgets[0].layout?.height_px).toBe(3 * 380 + 2 * 24);
  await expect(page.getByText("Page 2", { exact: true })).toBeVisible();
  if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-tall.png` });

  expect((await stored()).pages.map((one) => one.widgets.map((w) => w.type))).toEqual([["chart", "table", "kpi"]]);

  // Made lower again, the next page's widgets come back up.
  await openProperties(page);
  await page.getByLabel("Height", { exact: true }).fill("380");
  await page.getByLabel("Height", { exact: true }).press("Enter");
  await expect(page.getByText("Page 2", { exact: true })).toHaveCount(0);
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
  await expect(suggested.nth(0)).toContainText("GDP growth and Inflation: key figures at a glance");
  await expect(suggested.nth(1)).toContainText("GDP growth: trend and values over time");
  await expect(suggested.nth(2)).toContainText("Inflation: trend and values over time");

  await composeWidget(page, [{ type: "Line chart", indicator: "GDP growth" }, { type: "Table", indicator: "Inflation" }]);
  await page.getByRole("button", { name: "Close Widget 1" }).click();
  await expect(reportWidgets(page)).toContainText("GDP growth, InflationLine chart, Table");
  await next.click();
  const preview = page.getByRole("region", { name: "Preview" });
  await expect(preview.locator(".recharts-wrapper")).toHaveCount(1);
  await expect(preview.getByText("Inflation", { exact: true }).first()).toBeVisible();
  // The report is sent after the view changes, so the request is waited for before it is read.
  const posted = page.waitForResponse((response) => response.request().method() === "POST" && new URL(response.url()).pathname.endsWith("/reports"));
  await page.getByRole("button", { name: "Build the report" }).click();
  await expect(page.getByText("Preparing your report")).toBeVisible();
  await posted;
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
  await expect(page.getByText(/^Your report is ready: 1 widget/)).toBeVisible({ timeout: 15_000 });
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
  // The steps of the assistant stay closed until asked for, and stay open once they are.
  const steps = page.getByRole("button", { name: "Steps of the assistant" });
  await expect(page.locator('[data-robot="working"]')).toBeVisible();
  await expect(page.getByRole("list", { name: "Steps so far" })).toHaveCount(0);
  await steps.click();
  await expect(page.getByRole("list", { name: "Steps so far" })).toContainText("Get the values");
  await expect(page.getByText(/^Your report is ready: 1 widget/)).toBeVisible({ timeout: 15_000 });
  // The first message is no reply, so nothing there says that the chat has no AI model (owner report 2026-12-22).
  await expect(page.getByText(/Without an AI model/)).toHaveCount(0);
  if ((await steps.getAttribute("aria-expanded")) === "false") await steps.click();
  await expect(page.getByText("3 steps, 1 call to Data360")).toBeVisible();
  await expect(page.getByRole("list", { name: "Steps so far" })).toContainText("3 values");

  await page.getByRole("button", { name: "Rename the report to Growth in Kenya" }).click();
  const proposed = page.getByRole("region", { name: "Proposed changes" });
  await expect(proposed).toContainText("Rename the report to Growth in Kenya");
  // A reply the model could not give says why.
  await steps.last().click();
  await expect(page.getByText(/^Without an AI model: the AI service refused the sign-in$/)).toBeVisible();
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
  // The box opens when asked for: most people go straight to the widgets.
  await expect(box).toHaveCount(0);
  await page.getByRole("button", { name: "Need changes? Describe them here" }).click();
  await expect(box).toBeFocused();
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
  await guidedReport(page, { sections: false });
  await expect(page.getByRole("button", { name: /5\.7/ }).first()).toBeVisible({ timeout: 15_000 });
  const sidebar = page.getByRole("complementary", { name: "Canvas sidebar" });
  await openTab(page, "Templates");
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

/** The widgets of the last report sent, page by page. */
async function sentPages(request: import("@playwright/test").APIRequestContext) {
  const intake = (await (await request.get(`${API}/__sent`)).json()).at(-1);
  return (intake.pages as { widgets: { width: string; layout: { height_px: number } }[] }[]).map((page) =>
    page.widgets.map((widget) => [widget.width, widget.layout.height_px])
  );
}

test("L31 one widget or all of them can be resized in the Layout step, and Edit the request keeps the report", async ({ page, request }) => {
  await guidedAnswers(page);
  for (const kinds of [["Line chart", "Text"], ["Bar chart", "Text"], ["Table", "Text"]]) await composeWidget(page, kinds.map((kind) => ({ type: kind })));
  const next = page.getByRole("button", { name: "Continue" });
  await next.click();
  await page.getByText("Widgets only", { exact: true }).click();
  await expect(page.getByText("3 widgets on 1 page")).toBeVisible();
  const preview = page.getByRole("region", { name: "Preview" });
  const widths = () => preview.locator("[data-preview-widget]").evaluateAll((all) => all.map((one) => one.getAttribute("data-preview-widget")));
  expect(await widths()).toEqual(["half", "half", "half"]);

  // One widget alone, from the keyboard.
  await preview.getByRole("button", { name: /^Change the size of/ }).first().press("Enter");
  const bar = page.getByRole("group", { name: "Size of the selected widget" });
  await expect(bar.getByRole("radio", { name: /^Medium \. Half/ })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  expect(await widths()).toEqual(["full", "half", "half"]);
  await bar.getByText("Short", { exact: true }).click();
  await expect(bar.getByRole("radio", { name: "Short" })).toBeChecked();
  if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-size.png`, fullPage: true });

  // The same for all, and back.
  await bar.getByRole("button", { name: "Apply to all widgets" }).click();
  expect(await widths()).toEqual(["full", "full", "full"]);
  await bar.getByRole("button", { name: "Done" }).click();
  await expect(page.getByText("3 widgets have a size of their own.")).toBeVisible();
  await page.getByRole("button", { name: "Reset all sizes" }).click();
  expect(await widths()).toEqual(["half", "half", "half"]);

  // A widget as high as the page has a page of its own.
  await preview.getByRole("button", { name: /^Change the size of/ }).nth(1).click();
  await bar.getByText("Large", { exact: true }).click();
  await bar.getByText("Full page", { exact: true }).click();
  await expect(page.getByText("3 widgets on 3 pages")).toBeVisible();
  await bar.getByText("Tall", { exact: true }).click();
  await expect(page.getByText("3 widgets on 2 pages")).toBeVisible();
  await page.getByRole("button", { name: "Build the report" }).click();
  await expect(page).toHaveURL(/\/workspace/);
  await expect(page.getByText("Preparing your report")).toBeVisible();
  await expect(page.getByText("Preparing your report")).toHaveCount(0, { timeout: 20_000 });
  const sent = await sentPages(request);
  expect(sent).toEqual([[["half", 582], ["full", 582]], [["half", 582]]]);

  // Edit the request opens the steps with the report in them, sizes included.
  await page.getByRole("button", { name: /^Request:/ }).click();
  await page.getByRole("button", { name: "Edit the request" }).click();
  await expect(page).toHaveURL(/\/guided\?step=report/);
  await expect(page.getByText(/^Editing “/)).toBeVisible();
  await expect(page.getByRole("textbox", { name: "What topics should the report address?" })).toHaveValue("How has GDP growth in Kenya changed?");
  await expect(page.getByRole("radio", { name: /^Country profile/ })).toBeChecked();
  if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-editing.png`, fullPage: true });
  await next.click();
  await expect(page.getByRole("radio", { name: "Policymakers" })).toBeChecked();
  await next.click();
  await expect(page.getByRole("button", { name: "Remove Kenya" })).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Period: 2021 to 2023" })).toBeVisible();
  // Reloading a step keeps it as well.
  await page.reload();
  await expect(page.getByRole("button", { name: "Remove Kenya" })).toHaveCount(1);
  await next.click();
  await next.click();
  await expect(reportWidgets(page)).toHaveCount(3);
  await next.click();
  await expect(page.getByText("3 widgets on 2 pages")).toBeVisible();
  expect(await widths()).toEqual(["half", "full", "half"]);
  if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-edited-layout.png`, fullPage: true });

  // Starting over leaves the report.
  await page.getByRole("button", { name: "Start an empty request" }).click();
  await expect(page.getByRole("textbox", { name: "What topics should the report address?" })).toHaveValue("");
  await expect(page.getByText(/^Editing “/)).toHaveCount(0);
});

test("L32 a whole answer added to a report says so once, with a pop-up that opens the report", async ({ page }) => {
  await page.goto("/chat");
  const box = page.getByRole("textbox", { name: "Message" });
  await box.fill("Inflation in Kenya and Uganda, 2019 to 2021");
  await box.press("Enter");
  await expect(page.getByText("Response ready.")).toBeAttached();
  // An overview, the widgets, what the data show, a closing paragraph, then what to ask next.
  await expect(page.getByText("Here is an overview of Inflation, consumer prices (annual %) in Kenya and Uganda, from 2019 to 2021.")).toBeVisible();
  await expect(page.getByText("It is presented in 2 widgets: Inflation: bar chart and Inflation: line chart.")).toBeVisible();
  const order = [
    page.locator("[data-answer-widget]").last(),
    page.getByRole("heading", { name: "What the data show" }),
    page.getByText("Inflation in Kenya rose from 5.2 percent", { exact: false }),
    page.getByText("Prices rose in both economies over the period."),
    page.getByRole("button", { name: "Compare inflation in Kenya and Tanzania from 2015 to 2021" }),
  ];
  const tops = await Promise.all(order.map(async (one) => (await one.boundingBox())!.y));
  expect(tops).toEqual([...tops].sort((a, b) => a - b));
  // One Add to report and one Add all, however many widgets there are.
  await expect(page.getByRole("button", { name: "Add to report", exact: true })).toHaveCount(1);
  await page.getByRole("button", { name: "Add all to report: 2 widgets" }).click();
  const notice = page.getByRole("status").filter({ hasText: /^2 widgets added to “/ });
  await expect(notice).toBeVisible();
  await expect(page.getByText(/^Added to “/)).toHaveCount(1);
  if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-added.png` });
  await notice.getByRole("button", { name: "View report" }).click();
  await expect(notice).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Close the report" })).toBeVisible();
});

test("L33 the guided approach, offered in an empty chat, starts from the report on the canvas", async ({ page }) => {
  await page.goto("/reports");
  await page.getByRole("listitem").filter({ hasText: "Prices in Ghana" }).getByRole("button", { name: /^Open/ }).click();
  await expect(page.getByText("Inflation in Ghana").first()).toBeVisible();
  await openTab(page, "Chats");
  await page.getByRole("complementary", { name: "Canvas sidebar" }).getByRole("button", { name: "New chat", exact: true }).first().click();
  await page.getByRole("button", { name: "Try the guided approach" }).click();
  await expect(page).toHaveURL(/\/guided\?step=report/);
  await expect(page.getByText(/^Editing “Prices in Ghana”/)).toBeVisible();
  await expect(page.getByRole("textbox", { name: "What topics should the report address?" })).not.toHaveValue("");
});

// The 48 economies of Sub-Saharan Africa, whose names and number filled a chart (owner report 2026-12-22).
const AFRICA = "AGO Angola,BEN Benin,BWA Botswana,BFA Burkina Faso,BDI Burundi,CPV Cabo Verde,CMR Cameroon,CAF Central African Republic,TCD Chad,COM Comoros,COD Congo Dem. Rep.,COG Congo Rep.,CIV Cote d'Ivoire,GNQ Equatorial Guinea,ERI Eritrea,SWZ Eswatini,ETH Ethiopia,GAB Gabon,GMB Gambia,GHA Ghana,GIN Guinea,GNB Guinea-Bissau,KEN Kenya,LSO Lesotho,LBR Liberia,MDG Madagascar,MWI Malawi,MLI Mali,MRT Mauritania,MUS Mauritius,MOZ Mozambique,NAM Namibia,NER Niger,NGA Nigeria,RWA Rwanda,STP Sao Tome and Principe,SEN Senegal,SYC Seychelles,SLE Sierra Leone,SOM Somalia,ZAF South Africa,SSD South Sudan,SDN Sudan,TZA Tanzania,TGO Togo,UGA Uganda,ZMB Zambia,ZWE Zimbabwe"
  .split(",")
  .map((one, at) => ({ code: one.slice(0, 3), name: one.slice(4), value: 10 + ((at * 37) % 90) }));

test("L34 a long comment never covers its map, and a chart of 48 economies shows the highest and lowest", async ({ page }) => {
  const mark = (value: number, id: string) => ({ claim: id, display: String(value), verified: true });
  const chart = (type: string) => ({
    chart_type: type,
    allowed_chart_types: ["line", "bar", "area", "pie", "scatter"],
    y: { title: "%" },
    series: AFRICA.map(({ code, name, value }) => ({ name, points: [2015, 2019, 2023].map((year, at) => ({ x: String(year), y: value - 6 + at * 3, ...mark(value - 6 + at * 3, `clm_${code}${year}`) })) })),
  });
  const map = {
    indicator: { id: "x", database_id: "WB_WDI", name: "Access to electricity" },
    unit: "%",
    year: 2023,
    values: AFRICA.map(({ code, name, value }) => ({ economy: code, name, value, ...mark(value, `clm_${code}`) })),
  };
  const words = "Access to electricity rose in most economies of the region over the period, although the pace differed widely between them. ".repeat(12);
  const text = { blocks: [{ type: "paragraph", children: [{ text: words }] }] };
  await page.route(/\/api\/v1\/reports\/[^/]+$/, async (route) => {
    const response = await route.fetch();
    const report = await response.json();
    const base = report.pages[0].widgets[0];
    const made = (id: string, type: string, content: unknown, more = {}) => ({ ...base, id, type, title: `Electricity: ${id}`, content, layout: { height_px: 582 }, width: "half", insight: null, ...more });
    report.pages = [
      {
        ...report.pages[0],
        widgets: [
          made("one-map", "map", map, { insight: { children: [{ text: words }] } }),
          made("bar-text", "combined", { elements: [{ type: "chart", content: chart("bar") }, { type: "narrative", content: text }] }),
          made("map-text", "combined", { elements: [{ type: "map", content: map }, { type: "narrative", content: text }] }, { insight: { children: [{ text: words }] } }),
          made("lines", "chart", chart("line")),
        ],
      },
    ];
    await route.fulfill({ json: report });
  });
  await page.goto("/reports");
  await page.getByRole("listitem").filter({ hasText: "Prices in Ghana" }).getByRole("button", { name: /^Open/ }).click();
  const bars = page.getByText("Highest 5 and lowest 5 of 48 economies, 2023").first();
  await expect(bars).toBeVisible();
  await expect(page.getByText("Highest 3 and lowest 3 of 48 economies, by their value in 2023").first()).toBeVisible();
  // No legend for the bars, and one of six names for the lines.
  const chartOf = (name: string) => page.getByTestId(`rf__node-${name}`);
  await expect(chartOf("bar-text").locator(".recharts-legend-wrapper")).toHaveCount(0);
  await expect(chartOf("lines").locator("path.recharts-line-curve")).toHaveCount(6);
  // Every value is still in the data table.
  await expect(chartOf("bar-text").getByRole("columnheader")).toHaveCount(49);

  for (const name of ["one-map", "map-text"]) {
    const node = chartOf(name);
    await expect(node.locator("svg path[role=button]").first()).toBeAttached({ timeout: 20_000 });
    const boxes = await node.evaluate((root) => {
      const list = [...root.querySelectorAll("ul")].at(-1)!;
      const comment = root.querySelector("[data-insight]")!;
      const map = root.querySelector("svg[role=group]")!.parentElement!;
      const at = (one: Element) => one.getBoundingClientRect();
      return { map: at(map).height, listTop: at(list).top, mapBottom: at(map).bottom, listBottom: at(list).bottom, comment: at(comment).top, high: comment.clientHeight, whole: comment.scrollHeight };
    });
    expect(boxes.map).toBeGreaterThan(40);
    expect(boxes.mapBottom).toBeLessThanOrEqual(boxes.listTop);
    expect(boxes.listBottom).toBeLessThanOrEqual(boxes.comment);
    expect(boxes.high).toBeLessThanOrEqual(100);
    expect(boxes.whole).toBeGreaterThan(boxes.high);
  }
  if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-crowded.png` });
  for (const name of process.env.SHOT_DEV ? ["one-map", "bar-text", "map-text", "lines"] : []) {
    await chartOf(name).screenshot({ path: `${process.env.SHOT_DEV}-${name}.png` });
  }
});

/** The sections of the report as the chooser lists them, the place of the widgets included. */
const sectionRows = (page: import("@playwright/test").Page) => page.locator("[data-section-row]").evaluateAll((all) => all.map((one) => one.getAttribute("data-section-row")));
/** The headings of the sections on the canvas, in reading order. */
const sectionHeadings = (page: import("@playwright/test").Page) =>
  page.locator("#canvas-main [data-section-heading]").evaluateAll((all) =>
    all.map((one) => ({ text: one.textContent, at: one.getBoundingClientRect() })).sort((a, b) => a.at.left - b.at.left || a.at.top - b.at.top).map(({ text }) => text)
  );

test("L35 a guided report is a document: its sections are chosen, ordered and written around the widgets", async ({ page, request }) => {
  await guidedAnswers(page);
  await composeWidget(page, [{ type: "Line chart" }, { type: "Text" }]);
  await page.getByRole("button", { name: "Continue" }).click();
  // The sections are in a drop-down.
  await page.locator("[data-sections-toggle]").click();
  // One economy has nothing to be compared with, so no comparison is suggested.
  await expect.poll(() => sectionRows(page)).toEqual(["introduction", "overview", "findings", "conclusion"]);
  await expect(page.getByText("1 widget on 1 page, with 3 sections")).toBeVisible();
  // The widgets' own row can be neither moved nor removed.
  await expect(page.locator('[data-section-row="findings"] button')).toHaveCount(0);

  await page.getByRole("button", { name: "Add Data and sources" }).click();
  await expect(page.getByRole("button", { name: "Remove Data and sources" })).toBeFocused();
  await page.getByRole("button", { name: "Remove Overview" }).click();
  await expect(page.getByRole("button", { name: "Add Overview" })).toBeFocused();
  // One of the author's own needs a title. Enter adds it and does not build the report.
  await page.getByRole("button", { name: "Add your own section" }).click();
  await expect(page.getByRole("textbox", { name: "Section title" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Give the section a title.")).toBeVisible();
  await page.getByRole("textbox", { name: "What it should cover (optional)" }).fill("What growth means for the budget.");
  await page.getByRole("textbox", { name: "Section title" }).fill("Policy context");
  await page.getByRole("textbox", { name: "Section title" }).press("Enter");
  await expect(page).toHaveURL(/step=layout/);
  await expect.poll(() => sectionRows(page)).toEqual(["introduction", "findings", "own-1", "conclusion", "sources"]);
  await page.getByRole("button", { name: "Move Policy context down" }).press("Enter");
  await expect(page.getByRole("button", { name: "Move Policy context down" })).toBeFocused();
  await expect.poll(() => sectionRows(page)).toEqual(["introduction", "findings", "conclusion", "own-1", "sources"]);
  if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-sections.png`, fullPage: true });

  await page.getByRole("button", { name: "Build the report" }).click();
  await expect(page.getByText("Preparing your report")).toBeVisible();
  await expect(page.getByText("Preparing your report")).toHaveCount(0, { timeout: 20_000 });
  const intake = (await (await request.get(`${API}/__sent`)).json()).at(-1);
  expect(intake.sections).toEqual([
    { id: "introduction" }, { id: "findings" }, { id: "conclusion" },
    { id: "own-1", title: "Policy context", about: "What growth means for the budget." }, { id: "sources" },
  ]);
  const canvas = page.locator("#canvas-main");
  await expect(canvas.locator("[data-section-heading]")).toHaveCount(4);
  await expect.poll(() => sectionHeadings(page)).toEqual(["Introduction", "Conclusion", "Policy context", "Data and sources"]);
  await expect(canvas.getByText("This section has no text yet.", { exact: false })).toBeVisible();
  if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-document.png` });

  // Edit the request keeps the sections, and the sections are not widgets there.
  await page.getByRole("button", { name: /^Request:/ }).click();
  await page.getByRole("button", { name: "Edit the request" }).click();
  await page.goto("/guided?step=layout");
  await expect(page.getByText(/^1 widget on 2 pages, with 4 sections/)).toBeVisible();
  await page.locator("[data-sections-toggle]").click();
  await expect.poll(() => sectionRows(page)).toEqual(["introduction", "findings", "conclusion", "own-1", "sources"]);
});

test("L36 the sections of a draft are changed in the workspace, and a widget added goes before the closing ones", async ({ page, request }) => {
  await guidedAnswers(page);
  await composeWidget(page, [{ type: "Line chart" }, { type: "Text" }]);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("[data-sections-toggle]").click();
  for (const name of ["Introduction", "Overview", "Conclusion"]) await page.getByRole("button", { name: `Remove ${name}` }).click();
  await page.getByRole("button", { name: "Build the report" }).click();
  await expect(page.getByText("Preparing your report")).toBeVisible();
  await expect(page.getByText("Preparing your report")).toHaveCount(0, { timeout: 20_000 });
  const canvas = page.locator("#canvas-main");
  await expect(canvas.locator("[data-section-heading]")).toHaveCount(0);

  const dock = page.getByRole("button", { name: "Organize the report into sections" });
  await dock.click();
  const dialog = page.getByRole("dialog", { name: "Organize the report" });
  await expect.poll(() => sectionRows(page)).toEqual(["introduction", "overview", "findings", "conclusion"]);
  if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-organize.png` });
  await dialog.getByRole("button", { name: "Organize the report" }).click();
  await expect(canvas.locator("[data-section-heading]")).toHaveCount(3);
  await expect(canvas.getByText(/^Introduction: growth in Kenya reached/)).toBeVisible();

  // A new widget goes after the widgets, and the sections are then older than the report.
  await page.getByRole("button", { name: "Add widget", exact: true }).click();
  await page.getByRole("menuitem", { name: "Add Table" }).click();
  await expect(page.getByRole("button", { name: /The widgets have changed since the sections were written/ })).toBeVisible();
  const pages = async () => {
    const sent = await page.evaluate(() => sessionStorage.getItem("atlas.report"));
    const report = await (await request.get(`${API}/reports/${sent}`)).json();
    return report.pages.map((one: { widgets: { type: string; section?: { id: string } }[] }) => one.widgets.map((w) => w.section?.id ?? w.type));
  };
  expect(await pages()).toEqual([["introduction", "overview"], ["combined", "table"], ["conclusion"]]);
  await page.getByRole("button", { name: /The widgets have changed since the sections were written/ }).click();
  await expect(dialog.getByRole("checkbox", { name: /Write all sections again/ })).toBeChecked();
  await dialog.getByRole("button", { name: "Save the sections" }).click();
  await expect(dock).toBeVisible();
  await expect(page.getByRole("button", { name: /The widgets have changed/ })).toHaveCount(0);
  expect((await (await request.get(`${API}/__sent`)).json()).at(-1).rewrite).toBe(true);
});

test("L37 the report being made is drawn in squares that join, and the reply ends in one list of requests with icons", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await guidedAnswers(page);
  await expect(page.getByRole("button", { name: "Need changes? Describe them here" })).toBeVisible();
  if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-step5.png` });
  await composeWidget(page, [{ type: "Line chart" }, { type: "Text" }]);
  await page.getByRole("button", { name: "Continue" }).click();
  if (process.env.SHOT_DEV) {
    await page.getByRole("button", { name: "Build the report" }).scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${process.env.SHOT_DEV}-layout.png` });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("heading", { name: "Report sections" }).scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${process.env.SHOT_DEV}-narrow-sections.png` });
    await page.setViewportSize({ width: 1440, height: 900 });
  }
  await page.getByRole("button", { name: "Build the report" }).click();
  // Only the pages there will be are drawn: the opening sections with the widget under them, and the closing one, which fit one page.
  const pages = page.getByRole("list", { name: "The widgets of the report, page by page" });
  await expect(pages.locator("canvas")).toHaveCount(1);
  await expect(pages).toContainText("Introduction");
  await expect(pages).toContainText("Conclusion");
  if (process.env.SHOT_DEV) await page.waitForTimeout(350);
  if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-building.png` });
  await expect(page.getByRole("heading", { name: "Your report is ready" })).toBeVisible({ timeout: 20_000 });
  await expect(pages.locator('canvas[data-page-squares="joining"]')).toHaveCount(1);
  if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-joining.png` });
  if (process.env.SHOT_DEV) await page.waitForTimeout(200);
  if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-joined.png` });
  await expect(pages).toHaveCount(0);
  await expect(page.locator("#canvas-main [data-section-heading]")).toHaveCount(3);

  await page.goto("/chat");
  const box = page.getByRole("textbox", { name: "Message" });
  await box.fill("Inflation in Kenya and Uganda, 2019 to 2021");
  await box.press("Enter");
  await expect(page.locator('[data-robot="working"]')).toBeVisible();
  if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-thinking.png` });
  await expect(page.getByText("Response ready.")).toBeAttached();
  await expect(page.locator('[data-robot="working"]')).toHaveCount(0);
  await expect(page.getByRole("list", { name: "Suggested requests" })).toHaveCount(1);
  await page.getByRole("button", { name: "Copy", exact: true }).last().hover();
  await expect(page.getByRole("tooltip")).toHaveText("Copy");
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  if (process.env.SHOT_DEV) await page.screenshot({ path: `${process.env.SHOT_DEV}-reply.png` });
  if (process.env.SHOT_DEV) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${process.env.SHOT_DEV}-narrow-reply.png` });
  }
});

test("L38 what no longer fits a page runs on to the next, with the closing sections after it", async ({ page, request }) => {
  await guidedReport(page, { widgets: [["Line chart"], ["Table"], ["Key figure"]] });
  await expect(page.getByText("Preparing your report")).toHaveCount(0, { timeout: 15_000 });
  const id = await page.evaluate(() => sessionStorage.getItem("atlas.report"));
  type Stored = { pages: { widgets: { type: string; section?: { id: string } }[] }[] };
  const stored = async () =>
    ((await (await request.get(`${API}/reports/${id}`)).json()) as Stored).pages.map((one) => one.widgets.map((w) => w.section?.id ?? w.type)).filter((one) => one.length > 0);
  // The parts of the report as the API keeps them. The pages on the canvas fill whatever part comes next.
  const parts = [["introduction", "overview"], ["chart", "table", "kpi"], ["conclusion"]];
  await expect.poll(stored).toEqual(parts);
  // The number of the page the conclusion stands on: the pages are side by side or one under the other, in order.
  const conclusionOn = () =>
    page.evaluate(() => {
      const at = document.querySelector('#canvas-main [data-section-heading="conclusion"]')!.getBoundingClientRect();
      const sheets = [...document.querySelectorAll("#canvas-main .react-flow__node-page")].map((one) => one.getBoundingClientRect());
      return 1 + sheets.findIndex((one) => at.left >= one.left && at.left < one.right && at.top >= one.top && at.top < one.bottom);
    });
  await expect.poll(conclusionOn).toBe(1);
  const chart = page.locator(".react-flow__node").filter({ has: page.locator(".recharts-wrapper") });
  await chart.click({ position: { x: 30, y: 6 } });
  await openProperties(page);
  const height = page.getByLabel("Height", { exact: true });
  await height.fill("1188");
  await height.press("Enter");
  // The chart and the table beside it fill page 2.
  await expect.poll(conclusionOn).toBe(3);
  await height.fill("380");
  await height.press("Enter");
  await expect.poll(conclusionOn).toBe(1);
  await expect.poll(stored).toEqual(parts);
});

test("L39 a large request says its size and is not waited for, and one a report cannot hold says what to do", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (one) => {
    if (one.url().endsWith("/data/query")) asked.push(one.url());
  });
  let size = { values: 3250, seconds: 44, background: true, too_large: false };
  await page.route("**/api/v1/data/estimate", (route) =>
    route.fulfill({ json: { most_values: 5000, indicators: route.request().postDataJSON().indicators.map((one: object) => ({ ...one, ...size })) } })
  );
  await guidedAnswers(page);
  await expect(dataStatus(page).getByText("About 3,250 values. They are read while the report is built, in about 40 seconds.")).toBeVisible();
  // Nothing was fetched, and nothing keeps the person from going on.
  expect(asked).toEqual([]);
  await composeWidget(page, [{ type: "Line chart" }]);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Build the report" }).click();
  await expect(page.locator("#canvas-main .recharts-wrapper")).toBeVisible({ timeout: 20_000 });

  size = { values: 12_000, seconds: 157, background: true, too_large: true };
  await page.evaluate(() => sessionStorage.clear());
  await guidedAnswers(page);
  await expect(
    dataStatus(page).getByText("Up to 12,000 values, and a report holds 5,000 for each indicator. Please select fewer economies or years.")
  ).toBeVisible();
  expect(asked).toEqual([]);
});

test("L43 a double click opens the properties at the part pressed, and each part of an element is changed and saved", async ({ page, request }) => {
  await guidedReport(page, { sections: false, widgets: [["Bar chart"], ["Text", "Line chart", "Key figure"], ["Table"]] });
  await expect(page.getByText("Preparing your report")).toHaveCount(0);
  const nodes = page.locator("#canvas-main .react-flow__node-widget");
  const bar = nodes.filter({ has: page.locator(".recharts-bar") });
  const card = nodes.filter({ has: page.locator("[data-element]") });
  const table = nodes.filter({ has: page.locator('[data-part="value_title"]') });
  const properties = page.locator("[data-properties]");
  const close = () => page.getByRole("button", { name: "Close the properties" }).click();
  const reportId = await page.evaluate(() => sessionStorage.getItem("atlas.report"));
  type Content = { look?: Record<string, unknown> | null; series?: unknown; elements?: { type: string; content: Content }[] };
  const contents = async () =>
    ((await (await request.get(`${API}/reports/${reportId}`)).json()) as { pages: { widgets: { content: Content }[] }[] }).pages.flatMap((p) => p.widgets).map((w) => w.content);
  await expect(bar).toHaveCount(1);
  await expect(properties).toHaveCount(0);
  const before = (await contents())[0];

  // The labels along an axis lead to its title, which has no text yet. It is drawn as it is typed.
  await bar.locator(".recharts-xAxis-tick-labels text").first().dblclick();
  const x = properties.getByLabel("Title of the X axis");
  const y = properties.getByLabel("Title of the Y axis");
  await expect(x).toBeFocused();
  await page.keyboard.type("Calendar year");
  await expect(bar.locator('[data-part="x_title"]')).toContainText("Calendar year");
  await y.fill("Growth, %");
  await expect(bar.locator('[data-part="y_title"]')).toContainText("Growth, %");
  // What shows on the chart, and the name and colour of a series.
  await expect(bar.locator(".recharts-cartesian-grid line").first()).toBeAttached();
  await properties.getByRole("button", { name: "Grid lines" }).click();
  await expect(bar.locator(".recharts-cartesian-grid line")).toHaveCount(0);
  await properties.getByRole("button", { name: "Values", exact: true }).click();
  await properties.getByLabel(/^Name shown for/).first().fill("KEN");
  await properties.getByRole("button", { name: /^Color of / }).first().click();
  await properties.getByRole("button", { name: "Color 5" }).click();
  await expect
    .poll(async () => (await contents())[0].look)
    .toMatchObject({ x_title: "Calendar year", y_title: "Growth, %", grid: false, values: true, series: [{ name: "KEN", color: 5 }] });
  // The look is kept beside the data, which stays as it was.
  expect((await contents())[0].series).toEqual(before.series);

  // The title of an axis leads to its own field.
  await close();
  await expect(properties).toHaveCount(0);
  await bar.locator('[data-part="y_title"]').dblclick({ force: true });
  await expect(y).toBeFocused();

  // In a widget of several elements, the one pressed opens. The first click draws the chart again, and the second still counts.
  await close();
  await card.locator('[data-element="chart"] .recharts-surface').first().dblclick({ position: { x: 120, y: 60 }, force: true });
  await expect(page.getByRole("complementary", { name: "Properties of Line chart" })).toBeVisible();
  await x.fill("Year");
  await expect(card.locator('[data-part="x_title"]')).toContainText("Year");
  await card.locator('[data-element="kpi"]').dblclick({ position: { x: 20, y: 12 } });
  await expect(page.getByRole("complementary", { name: "Properties of Key figure" })).toBeVisible();
  await properties.getByRole("button", { name: "Large", exact: true }).click();
  await expect
    .poll(async () => (await contents())[1].elements?.map((one) => one.content.look ?? null))
    .toEqual([null, expect.objectContaining({ x_title: "Year" }), expect.objectContaining({ size: "large" })]);

  // The title of the widget is still typed in place.
  await close();
  await card.locator('[data-section="title"]').dblclick();
  await expect(properties).toBeVisible();
  await expect(card.locator('[data-section="title"] [data-inline-text]')).toBeFocused();
  await page.keyboard.press("Escape");

  // The title of a column in a table.
  await table.locator('[data-part="value_title"]').dblclick();
  await expect(properties.getByLabel("Title of the value column")).toBeFocused();
  await page.keyboard.type("Percent");
  await expect(table.locator('[data-part="value_title"]')).toHaveText("Percent");
  await expect.poll(async () => (await contents())[2].look).toMatchObject({ value_title: "Percent" });

  // All of it holds after a reload, and a title that is emptied goes away.
  await page.reload();
  await expect(bar.locator('[data-part="x_title"]')).toContainText("Calendar year", { timeout: 15_000 });
  await expect(card.locator('[data-part="x_title"]')).toContainText("Year");
  await expect(table.locator('[data-part="value_title"]')).toHaveText("Percent");
  await expect(bar.locator(".recharts-cartesian-grid line")).toHaveCount(0);
  await bar.locator('[data-part="x_title"]').dblclick({ force: true });
  await expect(x).toBeFocused();
  await x.fill("");
  await expect(bar.locator('[data-part="x_title"]')).toHaveCount(0);
  await expect.poll(async () => (await contents())[0].look?.x_title ?? null).toBeNull();
});
