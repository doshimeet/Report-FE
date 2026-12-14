import { expect } from "@playwright/test";

import { test } from "./atlas";

// The live-mode build (NEXT_PUBLIC_DATA_MODE=live) against the mock API in e2e/live/mock-api.mjs.
// Run with: npm run test:e2e:live. The main promise of live mode is checked first: no screen shows
// sample data, simulated content or fixtures, whatever the API answers.

const API = "http://localhost:8788/api/v1";
// No word boundaries: the page's text runs elements together ("...ReportSample data").
const SAMPLE = /sample|simulat|fixture/i;

test.beforeEach(async ({ request }) => {
  await request.post(`${API}/__reset`);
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
  await expect(kenya).toContainText("Version 2: 11 of 12 verified");
  await expect(kenya.getByRole("button", { name: "Open version 2 of Kenya since 2019: income per person as a new draft" })).toBeVisible();
  await expect(trade).toContainText("Not finalised yet");
  await expect(trade.getByRole("button", { name: /Open version/ })).toHaveCount(0);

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
