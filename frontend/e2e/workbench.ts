import { expect, test as base, type Locator, type Page } from "@playwright/test";

/** One widget of the report JSON, as the JSON panel shows it. */
export interface JsonWidget {
  widget_id: string;
  widget_instance_id: string;
  title: string;
  hidden: boolean;
  proposed: boolean;
  frame: { x: number; y: number; width: number; height: number };
  [key: string]: unknown;
}

export interface ReportJson {
  root_id: string;
  entity_type: string;
  version: number;
  status: string;
  query: string;
  counts: { pages: number; widgets: number };
  routes: { pages: { page_id: string; sections: { widgets: JsonWidget[] }[] }[] }[];
}

// Every test fails on an uncaught error or a console error, whatever it checks. A test that causes
// one on purpose sets `allowErrors`.
export const test = base.extend<{ allowErrors: boolean; errors: string[] }>({
  allowErrors: [false, { option: true }],
  errors: [
    async ({ page, allowErrors }, use) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(`Uncaught: ${error.message}`));
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(`Console: ${message.text()}`);
      });
      await use(errors);
      if (!allowErrors) expect(errors, "page and console errors").toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

/** The eleven widget types: the name in the palette, the title a new one gets, and its JSON id. */
export const WIDGETS = [
  { label: "Text", title: "Text block", id: "text-block", data: false },
  { label: "Rich text", title: "Rich text", id: "rich-text", data: false },
  { label: "Bar chart", title: "Bar chart", id: "bar-chart", data: true },
  { label: "Line chart", title: "Line chart", id: "line-chart", data: true },
  { label: "Area chart", title: "Area chart", id: "area-chart", data: true },
  { label: "Scatter plot", title: "Scatter plot", id: "scatter-chart", data: true },
  { label: "Pie chart", title: "Pie chart", id: "pie-chart", data: true },
  { label: "Key figure", title: "Key figure", id: "key-figure", data: true },
  { label: "Stats card", title: "Stats card", id: "key-figures", data: true },
  { label: "Table", title: "Table", id: "data-table", data: true },
  { label: "Country map", title: "Country map", id: "country-map", data: true },
] as const;

export class Workbench {
  constructor(readonly page: Page) {}

  // ---- The workspace ----

  async openBlankCanvas() {
    await this.page.goto("/workspace");
    await this.page.getByRole("button", { name: "Close and go to the blank canvas" }).click();
    await expect(this.canvas).toBeVisible();
  }

  get canvas() {
    return this.page.locator("#canvas-main");
  }

  /** The widgets on the canvas (the hidden print copy is not one of them). */
  get cards() {
    return this.canvas.locator(".react-flow__node article.widget-card");
  }

  card(title: string) {
    return this.canvas.locator(".react-flow__node").getByRole("article", { name: title, exact: true });
  }

  content(card: Locator) {
    return card.getByRole("region", { name: "Widget content" });
  }

  get printed() {
    return this.page.locator("[data-print-report]");
  }

  async add(label: string) {
    await this.page.getByRole("button", { name: "Add widget", exact: true }).click();
    await this.page.getByRole("menuitem", { name: `Add ${label}`, exact: true }).click();
  }

  /** Adds a widget and waits until it has its data. */
  async addReady(widget: { label: string; title: string; data: boolean }) {
    await this.add(widget.label);
    const card = this.card(widget.title);
    await expect(card).toBeVisible();
    await this.makeReady(widget.label);
    await this.expectReady(card);
    return card;
  }

  /** Data widgets fill themselves. A text block waits for a run started by hand. */
  async makeReady(label: string) {
    if (label !== "Text") return;
    await this.generate();
    await this.closeGenerate();
  }

  /** Starts a run from the dock, and retries the one widget the demo run fails on purpose. */
  async generate() {
    await this.startRun();
    await expect(this.drawer).toContainText(/Finished:/, { timeout: 60_000 });
    const retry = this.cards.getByRole("button", { name: /^Retry/ });
    if ((await retry.count()) > 0) await retry.first().click();
    await this.waitForReport();
  }

  async startRun() {
    await this.page.getByRole("button", { name: /^Generate report/ }).click();
    const again = this.drawer.getByRole("button", { name: "Generate again" });
    const confirm = this.page.getByRole("button", { name: /^Generate (1 widget|\d+ widgets)/ });
    await expect(again.or(confirm).first()).toBeVisible();
    if (await again.isVisible()) await again.click();
    await confirm.click();
    await expect(this.drawer).toBeVisible();
  }

  /** The page's own button, for the mouse (assistive technology uses the outline's). */
  async selectPage(n: number) {
    await this.canvas.getByRole("button", { name: `Select page ${n}`, includeHidden: true }).click();
    await expect(this.properties).toBeVisible();
  }

  async expectReady(card: Locator) {
    await expect(this.content(card)).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
    await expect(card.getByText("Proposed", { exact: true })).toHaveCount(0, { timeout: 30_000 });
  }

  async select(card: Locator) {
    if ((await card.getAttribute("data-selected")) !== "true") {
      await card.locator("header").click({ position: { x: 4, y: 4 } });
    }
    await expect(card).toHaveAttribute("data-selected", "true");
    await expect(this.properties).toBeVisible();
  }

  get properties() {
    return this.page.locator("[data-properties]");
  }

  async menu(card: Locator, ...path: string[]) {
    await card.getByRole("button", { name: /^More actions/ }).click();
    for (const [index, name] of path.entries()) {
      const item = this.page
        .getByRole(index === 0 ? "menuitem" : "menuitemradio", { name, exact: true })
        .last();
      await item.click();
    }
  }

  // ---- The report ----

  async json(): Promise<ReportJson> {
    const open = this.page.getByRole("button", { name: "Dev mode: view and edit the report as JSON" });
    const panel = this.page.getByRole("dialog", { name: "Dev mode" });
    await open.click();
    await expect(panel).toBeVisible();
    await panel.getByRole("button", { name: "Edit", exact: true }).click();
    const text = await panel.getByRole("textbox", { name: "Report JSON" }).inputValue();
    await panel.getByRole("button", { name: "Turn off Dev mode" }).click();
    await expect(panel).toBeHidden();
    return JSON.parse(text) as ReportJson;
  }

  async jsonWidgets() {
    return widgetsOf(await this.json());
  }

  /** Waits for a run over every widget on the canvas to end. */
  async waitForReport() {
    await expect(this.cards.first()).toBeVisible({ timeout: 30_000 });
    await expect(this.canvas.locator('.react-flow__node [aria-busy="true"]')).toHaveCount(0, { timeout: 60_000 });
    await expect(this.cards.getByText("Proposed", { exact: true })).toHaveCount(0);
  }

  // ---- The guided form ----

  get next() {
    return this.page.locator("form").getByRole("button", { name: /^(Continue|Build the report)/ });
  }

  async openGuided() {
    await this.page.goto("/guided");
    await this.expectStep("Describe the report");
  }

  async expectStep(title: string) {
    await expect(this.page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  }

  /** From the open first step to the named one, keeping the answers that are there. */
  async continueTo(title: string) {
    const heading = this.page.getByRole("heading", { level: 1 });
    for (let i = 0; i < GUIDED_STEPS.length; i++) {
      const now = await heading.innerText();
      if (now === title) return;
      await this.next.click();
      await expect(heading).not.toHaveText(now);
    }
    await this.expectStep(title);
  }

  async buildGuided() {
    await this.openGuided();
    await this.continueTo("Select the page layout");
    await this.next.click();
    await expect(this.page).toHaveURL(/\/workspace$/);
    await this.waitForReport();
  }

  async finalise() {
    await this.openGenerate();
    await this.page.getByRole("button", { name: "Finalise report" }).click();
  }

  get drawer() {
    return this.page.locator("#generate-drawer");
  }

  async openGenerate() {
    if (!(await this.drawer.isVisible())) {
      await this.page.getByRole("button", { name: /^Generate report/ }).click();
    }
    await expect(this.drawer).toBeVisible();
  }

  async closeGenerate() {
    if (await this.drawer.isVisible()) {
      await this.drawer.getByRole("button", { name: "Minimize the generate panel" }).click();
    }
  }

  // ---- The chat ----

  async openChat() {
    await this.page.goto("/chat");
    await expect(this.message).toBeVisible();
  }

  get message() {
    return this.page.getByRole("textbox", { name: "Message" });
  }

  async say(text: string) {
    await this.message.fill(text);
    await this.message.press("Enter");
    await this.waitForReply();
  }

  async waitForReply() {
    await expect(this.page.getByRole("button", { name: "Try again" })).toBeVisible({ timeout: 20_000 });
  }

  button(name: string | RegExp) {
    return this.page.getByRole("button", typeof name === "string" ? { name, exact: true } : { name });
  }
}

export const GUIDED_STEPS = [
  "Describe the report",
  "Define the audience",
  "Set the scope",
  "Select the data sources",
  "Select the page templates",
  "Select the page layout",
] as const;

export const widgetsOf = (json: ReportJson) =>
  json.routes.flatMap((r) => r.pages.flatMap((p) => p.sections.flatMap((s) => s.widgets)));

/** Nothing in the card is cut off at its edges (what scrolls inside the card is fine). */
export async function expectInside(card: Locator) {
  const spill = await card.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const out: string[] = [];
    for (const child of element.querySelectorAll("header, footer, [data-section], [role=region]")) {
      const rect = child.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (rect.left < box.left - 1 || rect.right > box.right + 1 || rect.top < box.top - 1 || rect.bottom > box.bottom + 1)
        out.push(child.getAttribute("data-section") ?? child.tagName);
    }
    return out;
  });
  expect(spill, "parts outside the card").toEqual([]);
}

/** No two widgets on the canvas cover each other. */
export async function expectNoOverlap(cards: Locator) {
  const boxes = await cards.evaluateAll((elements) =>
    elements.map((e) => {
      const { left, right, top, bottom } = e.getBoundingClientRect();
      return { name: e.getAttribute("aria-label"), left, right, top, bottom };
    })
  );
  const hits = boxes.flatMap((a, i) =>
    boxes
      .slice(i + 1)
      .filter((b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)
      .map((b) => `${a.name} covers ${b.name}`)
  );
  expect(hits).toEqual([]);
}
