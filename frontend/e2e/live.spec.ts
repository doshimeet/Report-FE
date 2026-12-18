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

/**
 * Walks the guided flow for Kenya's GDP growth, 2021 to 2023: with the pages it suggests, or Freeform.
 * Kenya is named in the request, so step 3 has it chosen already.
 */
async function guidedReport(page: import("@playwright/test").Page, { freeform = false } = {}) {
  await page.goto("/guided");
  const next = page.getByRole("button", { name: "Continue" });
  const request = page.getByRole("textbox", { name: "What topics should the report address?" });
  await expect(request).toHaveAttribute("placeholder", /For example/);
  await request.fill("How has GDP growth in Kenya changed?");
  await page.getByText("Country profile", { exact: true }).click();
  await next.click();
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
  if (freeform) {
    // No pages, so no layout step: the template step builds the report.
    await page.getByText("Freeform", { exact: true }).click();
    await expect(page.getByText("Layout", { exact: true })).toHaveCount(0);
  } else {
    await next.click();
    // With the API on, the API picks each page's widgets, so the last step counts pages only, at no sample rate.
    await expect(page.getByText(/The report will contain \d+ pages?, one for each selected template/)).toBeVisible();
  }
  await page.getByRole("button", { name: "Build the report" }).click();
  // The canvas says what is happening while the API plans the report and fetches its data.
  await expect(page.getByText("Generating the data and layout")).toBeVisible();
}

test("L6 the guided flow sends its pages to the API, which plans and generates the report", async ({ page, request }) => {
  await guidedReport(page);
  await expect(page).toHaveURL(/\/workspace/);
  // Generated: the numbers are the API's, and verified.
  await expect(page.getByRole("button", { name: /5\.7/ }).first()).toBeVisible({ timeout: 15_000 });
  const intake = (await (await request.get(`${API}/__sent`)).json()).at(-1);
  expect(intake.economies).toEqual(["KEN"]);
  expect(intake.sources).toEqual(["data360"]);
  expect(intake.period).toEqual({ from: 2021, to: 2023 });
  expect(intake.pages.length).toBeGreaterThan(0);
  for (const choice of intake.pages) expect(typeof choice.layout).toBe("string");
});

test("L8 Freeform sends no pages, opens a freeform canvas, and the request can be edited in steps", async ({ page, request }) => {
  await guidedReport(page, { freeform: true });
  await expect(page.getByRole("button", { name: /5\.7/ }).first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Generating the data and layout")).toHaveCount(0);
  const intake = (await (await request.get(`${API}/__sent`)).json()).at(-1);
  expect(intake.pages).toBeNull();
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
  await guidedReport(page);
  await expect(page.getByRole("button", { name: /5\.7/ }).first()).toBeVisible({ timeout: 15_000 });

  // A chart switches between the five chart styles the API offers, drawn by the designed chart.
  const styles = page.getByRole("group", { name: "Chart type" }).first();
  for (const name of ["Line", "Bar", "Area", "Pie", "Scatter"]) await expect(styles.getByRole("button", { name })).toBeVisible();
  await styles.getByRole("button", { name: "Pie" }).click();
  await expect(styles.getByRole("button", { name: "Pie" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".recharts-pie").first()).toBeAttached();

  // The same widget shows statistics of its values: 7.6, 4.8 and 5.7 in the mock API.
  await page.getByRole("button", { name: "Calculate" }).first().click();
  const calculation = page.getByRole("combobox", { name: "Calculation" });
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

test("L13 Dev mode shows the report as JSON, and the JSON and the widgets change each other", async ({ page, request }) => {
  await guidedReport(page);
  await expect(page.getByRole("button", { name: /5\.7/ }).first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Generating the data and layout")).toHaveCount(0);
  const toggle = page.getByRole("button", { name: "Dev mode: view and edit the report as JSON" });
  const code = page.getByRole("textbox", { name: "Report JSON" });
  const apply = page.getByRole("button", { name: "Apply changes" });

  // Off: no JSON anywhere.
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await expect(code).toHaveCount(0);
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");

  // It opens as a tree that folds like the browser's inspector; Edit shows the text to change.
  const tree = page.locator(".json-tree");
  await expect(tree).toBeVisible();
  await expect(code).toHaveCount(0);
  await page.getByRole("button", { name: "Collapse all" }).click();
  await expect(tree.locator("details[open]")).toHaveCount(0);
  await page.getByRole("button", { name: "Expand all" }).click();
  await expect(tree.locator("details:not([open])")).toHaveCount(0);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(code).toBeVisible();

  type Node = {
    widget_instance_id: string; kind: string; title: string; description: string; hidden: boolean; size: string;
    visual: string; template: string | null; legend: string[] | null;
    frame: { x: number; y: number; width: number; height: number };
    content: { api: { id: string; title: string; content: { chart_type?: string; series?: { points: { display: string }[] }[] } } };
  };
  type Tree = { version: number; routes: { pages: { sections: { widgets: Node[] }[] }[] }[] };
  const read = async () => JSON.parse(await code.inputValue()) as Tree;
  const nodes = (tree: Tree) => tree.routes[0].pages.flatMap((p) => p.sections.flatMap((s) => s.widgets));
  const write = async (change: (tree: Tree) => void) => {
    const tree = await read();
    change(tree);
    await code.fill(JSON.stringify(tree, null, 2));
    await apply.click();
  };
  const chartOf = (tree: Tree) => nodes(tree).find((node) => node.kind === "chart")!;
  const reportId = await page.evaluate(() => sessionStorage.getItem("atlas.report"));
  type Stored = { pages: { widgets: { id: string; title: string; state: string; width: string; content: { chart_type?: string } }[] }[] };
  const stored = async () => ((await (await request.get(`${API}/reports/${reportId}`)).json()) as Stored).pages.flatMap((p) => p.widgets);

  // Widget to JSON: a chart style picked on the canvas shows in it.
  await page.getByRole("group", { name: "Chart type" }).first().getByRole("button", { name: "Bar" }).click();
  await expect.poll(async () => chartOf(await read()).content.api.content.chart_type).toBe("bar");
  // Each widget names its visual, the template of its page and, for a chart, what its legend lists.
  // The visual follows the chart style; the fields are read from the widget, so editing them is refused.
  const chartNode = chartOf(await read());
  expect(chartNode.visual).toBe("bar");
  expect(chartNode.template).not.toBeNull();
  expect(chartNode.legend?.length ?? 0).toBeGreaterThan(0);
  expect(nodes(await read()).every((node) => typeof node.visual === "string" && node.template !== null)).toBe(true);
  await code.fill((await code.inputValue()).replace(/"visual": "bar"/, '"visual": "pie"'));
  await apply.click();
  await expect(page.getByText(/visual cannot be changed here/)).toBeVisible();
  await page.getByRole("button", { name: "Discard changes" }).click();

  // JSON to widget: title, chart style and size, on the canvas and in the API.
  const id = chartOf(await read()).content.api.id;
  await write((tree) => {
    const chart = chartOf(tree);
    chart.title = "Written in the JSON";
    chart.content.api.content.chart_type = "area";
    chart.size = chart.size === "full" ? "half" : "full";
  });
  await expect(page.getByText("Changes applied to the report.").first()).toBeVisible();
  const card = page.locator(`.react-flow__node[data-id="${id}"]`);
  await expect(card.getByText("Written in the JSON").first()).toBeVisible();
  await expect(card.locator(".recharts-area").first()).toBeAttached();
  await expect.poll(async () => (await stored()).find((w) => w.id === id)).toMatchObject({ title: "Written in the JSON", content: { chart_type: "area" } });
  const size = chartOf(await read()).size;
  await expect.poll(async () => (await stored()).find((w) => w.id === id)?.width).toBe(size);
  await expect.poll(async () => chartOf(await read()).content.api.title).toBe("Written in the JSON");

  // What cannot be changed says so, and nothing of that edit is applied.
  await write((tree) => {
    chartOf(tree).title = "Not applied";
    chartOf(tree).content.api.content.series![0].points[0].display = "99.9";
  });
  await expect(page.getByText(/figures come from the data source and cannot be typed/)).toBeVisible();
  await expect(card.getByText("Not applied")).toHaveCount(0);
  await code.fill("{ not json");
  await apply.click();
  await expect(page.getByText(/This is not valid JSON/)).toBeVisible();

  // An edit that waits survives a change on the canvas, and Discard goes back to the report.
  await page.getByRole("button", { name: "Discard changes" }).click();
  const pending = await read();
  chartOf(pending).title = "Waiting";
  await code.fill(JSON.stringify(pending, null, 2));
  await page.getByRole("group", { name: "Chart type" }).first().getByRole("button", { name: "Line" }).click();
  await expect(page.getByText(/The report has changed since you started editing/)).toBeVisible();
  await apply.click();
  await expect(card.getByText("Waiting").first()).toBeVisible();
  expect(chartOf(await read()).content.api.content.chart_type).toBe("line");

  // The order of the JSON is the order of the report, and a widget taken out of it can be brought back.
  const order = nodes(await read()).map((node) => node.widget_instance_id);
  expect(order.length).toBeGreaterThan(1);
  await write((tree) => {
    const widgets = tree.routes[0].pages[0].sections.flatMap((s) => s.widgets).reverse();
    tree.routes[0].pages[0].sections = [{ ...tree.routes[0].pages[0].sections[0], widgets }];
  });
  await expect.poll(async () => nodes(await read())[0].widget_instance_id).not.toBe(order[0]);
  const gone = nodes(await read())[0];
  await write((tree) => {
    tree.routes[0].pages[0].sections[0].widgets.shift();
  });
  await expect(page.locator(`.react-flow__node[data-id="${gone.content.api.id}"]`)).toHaveCount(0);
  await expect.poll(async () => (await stored()).find((w) => w.id === gone.content.api.id)?.state).toBe("hidden");

  // Off again: the JSON is gone.
  await page.getByRole("button", { name: "Turn off Dev mode" }).click();
  await expect(code).toHaveCount(0);
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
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
