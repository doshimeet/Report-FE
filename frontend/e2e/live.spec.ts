import { expect } from "@playwright/test";

import { test } from "./atlas";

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
  await expect(kenya).toContainText("11 of 12 numbers verified");
  await expect(kenya).toContainText("Draft");
  await expect(trade).toContainText("No numbers yet");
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

test.describe("when the API cannot be reached", () => {
  test.use({ allowErrors: true });

  test("L4 the app says so and never falls back to sample data", async ({ page }) => {
    await page.route(`${API}/me`, (route) => route.abort("connectionrefused"));
    await page.goto("/chat");
    await expect(page.getByRole("heading", { name: "Atlas Studio is not available right now" })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Message" })).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText(SAMPLE);

    // Once it answers, Try again lets the person in.
    await page.unroute(`${API}/me`);
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByRole("textbox", { name: "Message" })).toBeVisible();
  });
});
