import AxeBuilder from "@axe-core/playwright";

import type { Page } from "@playwright/test";

import { Workbench, GUIDED_STEPS, expect, test } from "./workbench";

async function seriousProblems(page: Page) {
  await expect(page.getByText("Loading Development Data Workbench")).toHaveCount(0);
  await expect(page.getByRole("main").or(page.getByRole("dialog")).first()).toBeVisible();
  await page.waitForTimeout(1000);
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .exclude("nextjs-portal")
    .analyze();
  return violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(" ")} ${n.any[0]?.message ?? ""}`).slice(0, 8).join(" | ")}`);
}

const PAGES = ["/home", "/start", "/guided", "/chat", "/workspace", "/reports"];

for (const path of PAGES) {
  for (const [device, width, height] of [
    ["a desktop", 1440, 900],
    ["a phone", 375, 812],
  ] as const) {
    test(`P01 ${path} loads on ${device} with no sideways scrolling`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(path);
      await expect(page.getByText("Loading Development Data Workbench")).toHaveCount(0);
      await expect(page.getByRole("main").or(page.getByRole("dialog")).first()).toBeVisible();
      await page.waitForTimeout(500);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
  }

  test(`P04 ${path} has no serious accessibility problem`, async ({ page }) => {
    await page.goto(path);
    expect(await seriousProblems(page)).toEqual([]);
  });
}

for (const theme of ["ocean", "forest", "plum"]) {
  test.describe(`dark mode with the ${theme} theme`, () => {
    test.beforeEach(({ page }) =>
      page.addInitScript((id) => {
        localStorage.setItem("workbench.mode", "dark");
        localStorage.setItem("workbench.theme", id);
      }, theme),
    );
    for (const path of PAGES) {
      test(`P06 ${path} is dark and has no serious accessibility problem`, async ({ page }) => {
        await page.goto(path);
        expect(await seriousProblems(page)).toEqual([]);
        const [red, green, blue] = await page.evaluate(() =>
          getComputedStyle(document.body).backgroundColor.match(/\d+/g)!.map(Number),
        );
        expect(Math.max(red, green, blue)).toBeLessThan(60);
      });
    }
    test("P07 a report and its properties have no serious accessibility problem", async ({ page }) => {
      const workbench = new Workbench(page);
      await workbench.buildGuided();
      await workbench.select(workbench.cards.first());
      expect(await seriousProblems(page)).toEqual([]);
    });
    test("P07 the chat with the report beside it has no serious accessibility problem", async ({ page }) => {
      const workbench = new Workbench(page);
      await workbench.openChat();
      await workbench.say("Compare inflation in Kenya and Uganda from 2015 to 2020");
      await workbench.button("Add to report: 3 widgets").click();
      await workbench.button("View report with 3 widgets").click();
      expect(await seriousProblems(page)).toEqual([]);
    });
  });
}

test("P08 dark mode is chosen in the theme menu, works with a theme and is kept", async ({ page }) => {
  await new Workbench(page).openBlankCanvas();
  const root = page.locator("html");
  const choose = async (name: string) => {
    await page.getByRole("button", { name: "Colour theme" }).click();
    await page.getByRole("menuitemradio", { name }).click();
  };
  await expect(root).not.toHaveClass(/dark/);
  await choose("Dark mode");
  await choose("Forest");
  await expect(root).toHaveClass(/dark/);
  await page.reload();
  await expect(root).toHaveClass(/dark/);
  await expect(root).toHaveAttribute("data-theme", "forest");
  // The chat page has the same menu, and light comes back.
  await page.goto("/chat");
  await expect(root).toHaveClass(/dark/);
  await choose("Light mode");
  await expect(root).not.toHaveClass(/dark/);
  await page.reload();
  await expect(root).not.toHaveClass(/dark/);
});

test("P10 the axis labels of a chart can be read in dark mode", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("workbench.mode", "dark"));
  const workbench = new Workbench(page);
  await workbench.openChat();
  await workbench.say("Compare inflation in Kenya and Uganda from 2015 to 2020");
  const label = page.locator(".recharts-cartesian-axis-tick-value").first();
  await expect(label).toBeAttached();
  const fill = await label.evaluate((node) => getComputedStyle(node).fill);
  const channels = fill.match(/\d+/g)!.map(Number).slice(0, 3);
  expect(Math.min(...channels)).toBeGreaterThan(140);
});

test("P11 the locked Download button is not faded to grey in dark mode", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("workbench.mode", "dark"));
  const workbench = new Workbench(page);
  await workbench.openBlankCanvas();
  const download = page.getByRole("button", { name: /Download/ }).first();
  await expect(download).toHaveAttribute("aria-disabled", "true");
  const [opacity, text] = await download.evaluate((node) => {
    const style = getComputedStyle(node);
    return [Number(style.opacity), style.color.match(/\d+/g)!.map(Number)];
  });
  // Not faded to grey: full opacity, and the label keeps the header's white.
  expect(opacity).toBe(1);
  expect(Math.min(...text.slice(0, 3))).toBeGreaterThan(230);
});

test("P09 the downloaded report stays light in dark mode", async ({ page }) => {
  const workbench = new Workbench(page);
  await workbench.buildGuided();
  const look = () =>
    page.locator("[data-print-widget]").first().evaluate((widget) => {
      const card = widget.querySelector(".widget-card") ?? widget;
      const heading = widget.querySelector("h1, h2, h3, p")!;
      return [getComputedStyle(card).backgroundColor, getComputedStyle(heading).color];
    });
  const light = await look();
  expect(light[0]).toBe("rgb(255, 255, 255)");
  await page.getByRole("button", { name: "Colour theme" }).click();
  await page.getByRole("menuitemradio", { name: "Dark mode" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  expect(await look()).toEqual(light);
});

test("P02 the old addresses lead to the new pages", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/home$/);
  await page.goto("/canvas");
  await expect(page).toHaveURL(/\/workspace$/);
});

test("P03 the start page leads to the guided form and the chat", async ({ page }) => {
  await page.goto("/start");
  await page.getByRole("link", { name: /Start guided/ }).click();
  await expect(page).toHaveURL(/\/guided$/);
  await page.goto("/start");
  await page.getByRole("link", { name: /Open the chat/ }).click();
  await expect(page).toHaveURL(/\/chat$/);
});

test("P05 the guided form can be completed with the keyboard alone", async ({ page }) => {
  const workbench = new Workbench(page);
  await workbench.openGuided();
  for (const title of GUIDED_STEPS) {
    await workbench.expectStep(title);
    // Tab from the heading to the button at the foot, as a keyboard user would.
    for (let i = 0; i < 80; i++) {
      await page.keyboard.press("Tab");
      if (await workbench.next.evaluate((button) => button === document.activeElement)) break;
    }
    await expect(workbench.next).toBeFocused();
    await page.keyboard.press("Enter");
  }
  await expect(page).toHaveURL(/\/workspace$/);
  await workbench.waitForReport();
});
