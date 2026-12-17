import AxeBuilder from "@axe-core/playwright";

import { Workbench, expect, test, widgetsOf } from "./workbench";

const COMPLETE = "Compare inflation in Kenya and Uganda from 2015 to 2020";
const OTHER = "GDP growth in Ghana from 2010 to 2020";

let workbench: Workbench;
test.beforeEach(async ({ page }) => {
  workbench = new Workbench(page);
  await workbench.openChat();
});

const facts = () => workbench.page.getByRole("list").filter({ has: workbench.page.getByText("Economies:") }).last();
/** The widgets of the last answer. */
const answer = () => workbench.page.getByRole("list", { name: "Widgets in this response" }).last();
const cards = () => answer().locator("[data-answer-widget]");
const card = (kind: string) => answer().locator(`[data-answer-widget="${kind}"]`);
const add = (kind: string) => card(kind).getByRole("button", { name: /^Add to report/ });
const pane = () => workbench.page.getByRole("region", { name: "Report", exact: true });

test.describe("the questions", () => {
  test("C01 a complete request is answered in the chat, on the same page", async ({ page }) => {
    await workbench.say(COMPLETE);
    await expect(page).toHaveURL(/\/chat$/);
    await expect(page.getByText(/The requested data are presented below/)).toContainText("Inflation in Kenya and Uganda, 2015 to 2020");
    await expect(cards()).toHaveCount(3);
    await expect(card("bar")).toContainText("Inflation");
    await expect(card("datatable")).toContainText("Uganda");
    // Nothing offers to leave for the guided form, and nothing is in a report yet.
    await expect(workbench.button(/guided|Build this report|Edit the plan/i)).toHaveCount(0);
    await expect(pane()).toHaveCount(0);
  });

  test("C02 a follow-up changes only what it names", async ({ page }) => {
    await workbench.say(COMPLETE);
    await workbench.say("Use 2018 to 2022 instead");
    await expect(page.getByText(/The data have been updated/)).toContainText("Inflation in Kenya and Uganda, 2018 to 2022");
  });

  test("C03 a follow-up can ask for another visual", async () => {
    await workbench.say(COMPLETE);
    await workbench.button("Display the data on a map").click();
    await workbench.waitForReply();
    await expect(cards()).toHaveCount(1);
    await expect(card("map")).toBeVisible();
    await workbench.say("Show it in a table");
    await expect(cards()).toHaveCount(1);
    await expect(card("datatable")).toContainText("Kenya");
    // A line shows one economy, so each of the two gets its own.
    await workbench.say("Show the trend over time");
    await expect(card("line")).toHaveCount(2);
    await expect(card("line").first()).toContainText("Inflation, Kenya");
    await expect(card("line").last()).toContainText("Inflation, Uganda");
  });

  test("C04 every widget of an answer is labelled as sample data", async () => {
    await workbench.say("GDP growth, inflation and population in Kenya from 2015 to 2020");
    await expect(cards()).toHaveCount(5);
    await expect(cards().getByText("Sample data", { exact: true })).toHaveCount(5);
  });

  test("C05 a vague request is narrowed down by questions", async ({ page }) => {
    await workbench.say("Prepare a report on health.");
    await expect(page.getByText("Which economies should the data cover?")).toBeVisible();
    await expect(page.locator("[data-answer-widget]")).toHaveCount(0);
    await expect(workbench.button("Continue")).toBeDisabled();
    await page.getByText("Kenya", { exact: true }).click();
    await page.getByText("India", { exact: true }).click();
    await workbench.button("Continue").click();
    await workbench.waitForReply();
    await expect(page.getByText("Which indicators are required?")).toBeVisible();
    await page.getByText("Life expectancy", { exact: true }).click();
    await workbench.button("Continue").click();
    await workbench.waitForReply();
    await expect(page.getByText("Which years should the data cover?")).toBeVisible();
    await workbench.button("2016 to 2025").click();
    await workbench.waitForReply();
    await expect(page.getByText(/The requested data are presented below/)).toContainText("Life expectancy in Kenya and India, 2016 to 2025");
    await expect(card("bar")).toBeVisible();
    await expect(page).toHaveURL(/\/chat$/);
  });

  test("C06 an attached document is a source of the answer", async ({ page }) => {
    await workbench.button(/^Documents$/).click();
    await page.locator('input[type="file"]').setInputFiles({
      name: "ghana-notes.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Ghana kept inflation under control between 2016 and 2021."),
    });
    await expect(page.getByText("ghana-notes.txt").first()).toBeVisible();
    await workbench.say("Prepare a report on this document");
    // Its economy is the first one suggested.
    await expect(page.getByRole("group", { name: "Suggested answers" }).getByRole("checkbox").first()).toHaveAccessibleName("Ghana");
    await workbench.say("Ghana inflation, 2016 to 2021");
    await expect(page.getByText(/^Sources:/)).toContainText("Your uploaded documents");
    await expect(page.getByText(/^Sources:/)).toContainText("ghana-notes.txt");
  });

  test("C07 an answer that cannot be read is asked again", async ({ page }) => {
    await workbench.say("Report on Kenya");
    await workbench.say("asdf");
    await expect(page.getByText("I could not identify the indicators in your reply.", { exact: false })).toBeVisible();
    await expect(facts()).toContainText("Economies: Kenya");
  });

  test("C08 the choices can be left to the assistant", async ({ page }) => {
    await workbench.say("Hello");
    for (let i = 0; i < 3; i++) {
      await workbench.button("Select on my behalf").click();
      await workbench.waitForReply();
    }
    await expect(page.getByText(/In the absence of a selection, the following are proposed/)).toBeVisible();
    await expect(cards().first()).toBeVisible();
  });

  test("C09 years without data are explained", async ({ page }) => {
    await workbench.say("Kenya inflation from 2030 to 2040");
    await expect(page.getByText(/Data are available for 1990 to 2025/)).toBeVisible();
    await workbench.say("1980 to 2000");
    await expect(page.getByText(/Data are available only for 1990 to 2025, so the period was adjusted/)).toBeVisible();
    await expect(page.getByText(/The requested data are presented below/)).toContainText("1990 to 2000");
  });
});

test.describe("add to report", () => {
  test("C10 the first widget starts a report, and View report takes its place", async ({ page }) => {
    await workbench.say(COMPLETE);
    await add("bar").click();
    await expect(card("bar")).toContainText(`Added to “${COMPLETE}”`);
    const view = card("bar").getByRole("button", { name: /^View report/ });
    await expect(view).toBeFocused();
    await expect(add("bar")).toHaveCount(0);
    await expect(add("stats")).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "1 widget added" })).toBeVisible();
    await expect(pane()).toHaveCount(0);
  });

  test("C11 View report opens the report beside the chat, which goes on", async ({ page }) => {
    await workbench.say(COMPLETE);
    await add("bar").click();
    await card("bar").getByRole("button", { name: /^View report/ }).click();
    await expect(pane().locator("[data-report-widget]")).toHaveCount(1);
    await expect(pane()).toContainText("Inflation");
    // Chat on the left, report on the right, neither over the other.
    const chat = (await workbench.message.boundingBox())!;
    const report = (await pane().boundingBox())!;
    expect(chat.x + chat.width).toBeLessThanOrEqual(report.x);
    expect(report.width).toBeGreaterThan(400);
    // A widget added from the chat shows in the report at once.
    await add("datatable").click();
    await expect(pane().locator("[data-report-widget]")).toHaveCount(2);
    await workbench.say("Use 2018 to 2022 instead");
    await add("bar").click();
    await expect(pane().locator("[data-report-widget]")).toHaveCount(3);
    await page.getByRole("button", { name: "Close the report" }).click();
    await expect(pane()).toHaveCount(0);
    await expect(workbench.button("Show the report")).toBeVisible();
  });

  test("C12 all widgets of an answer can be added at once, each only once", async () => {
    await workbench.say(COMPLETE);
    await add("stats").click();
    await workbench.button("Add to report: 3 widgets").click();
    await workbench.button("View report with 3 widgets").click();
    await expect(pane().locator("[data-report-widget]")).toHaveCount(3);
    for (const kind of ["bar", "stats", "datatable"]) await expect(add(kind)).toHaveCount(0);
  });

  test("C13 with several reports the person is asked which one", async ({ page }) => {
    await workbench.say(COMPLETE);
    await add("bar").click();
    await card("bar").getByRole("button", { name: "Add to another report" }).click();
    await page.getByRole("menuitem", { name: "New report" }).click();
    // Two reports now: the next widget has to say where it goes.
    await add("stats").click();
    const menu = page.getByRole("menu");
    await expect(menu).toContainText("Select a report");
    await expect(menu.getByRole("menuitem")).toHaveCount(3);
    await menu.getByRole("menuitem").nth(1).click();
    await card("stats").getByRole("button", { name: /^View report/ }).click();
    await expect(pane().locator("[data-report-widget]")).toHaveCount(2);
    // The other report holds one, and can be shown from here.
    const picker = pane().getByRole("combobox", { name: "Report shown" });
    await expect(picker.locator("option")).toHaveCount(2);
    await picker.selectOption({ index: 1 });
    await expect(pane().locator("[data-report-widget]")).toHaveCount(1);
  });

  test("C14 the chat opens the report when asked to", async ({ page }) => {
    await workbench.say("Show me my report");
    await expect(page.getByText("No report is available.", { exact: false })).toBeVisible();
    await expect(pane()).toHaveCount(0);
    await workbench.say(COMPLETE);
    await add("bar").click();
    await workbench.say("Can you take me to my report?");
    await expect(pane().locator("[data-report-widget]")).toHaveCount(1);
    await expect(page.getByText("Your report is open beside this chat.", { exact: false })).toBeVisible();
    // The question about the report is no part of the data request.
    await workbench.say("Use 2018 to 2022 instead");
    await expect(page.getByText(/The data have been updated/)).toContainText("Inflation in Kenya and Uganda, 2018 to 2022");
  });

  test("C15 the report opens in the workspace with the same chat beside it", async ({ page }) => {
    await workbench.say(COMPLETE);
    await workbench.button("Add to report: 3 widgets").click();
    await workbench.button("View report with 3 widgets").click();
    await pane().getByRole("button", { name: "Edit in the workspace" }).click();
    await expect(page).toHaveURL(/\/workspace\?chat=open$/);
    await expect(workbench.cards).toHaveCount(3);
    await expect(page.getByText(/The requested data are presented below/)).toBeVisible();
    // Added with its data, and the same numbers as in the chat.
    const json = await workbench.json();
    expect(json.query).toBe(COMPLETE);
    expect(widgetsOf(json).every((w) => !w.proposed)).toBe(true);
    const bar = widgetsOf(json).find((w) => w.kind === "bar")!.content as { data: { label: string }[] };
    expect(bar.data.map((d) => d.label)).toEqual(["Kenya", "Uganda"]);
    // Still chatting, and still adding.
    await workbench.say("Display the data on a map");
    await add("map").click();
    await expect(workbench.cards).toHaveCount(4);
  });

  test("C16 a widget deleted from the report can be added again", async ({ page }) => {
    await workbench.say(COMPLETE);
    await add("bar").click();
    await workbench.say("Edit my report in the workspace");
    await workbench.button("Edit in the workspace").click();
    await expect(workbench.cards).toHaveCount(1);
    await workbench.menu(workbench.cards.first(), "Delete (undoable)");
    await expect(workbench.cards).toHaveCount(0);
    await expect(page.locator('[data-answer-widget="bar"]').getByRole("button", { name: /^Add to report/ })).toBeVisible();
  });

  test("C17 reports are kept over a refresh and listed", async ({ page }) => {
    await workbench.say(COMPLETE);
    await add("bar").click();
    await card("bar").getByRole("button", { name: "Add to another report" }).click();
    await page.getByRole("menuitem", { name: "New report" }).click();
    await page.goto("/reports");
    await expect(page.getByRole("heading", { name: "Other reports in progress" })).toBeVisible();
    await page.getByRole("button", { name: `Open ${COMPLETE}` }).click();
    await expect(page).toHaveURL(/\/workspace$/);
    await expect(workbench.cards).toHaveCount(1);
  });

  test("C18 on a narrow screen the report takes the chat's place and gives it back", async ({ page }) => {
    await page.setViewportSize({ width: 600, height: 900 });
    await workbench.say(COMPLETE);
    await add("bar").click();
    await card("bar").getByRole("button", { name: /^View report/ }).click();
    await expect(pane()).toBeVisible();
    await expect(workbench.message).toBeHidden();
    await workbench.button("Back to the chat").click();
    await expect(workbench.message).toBeVisible();
  });
});

test("C21 the chat with the report beside it has no serious accessibility problem", async ({ page }) => {
  await workbench.say(COMPLETE);
  await workbench.button("Add to report: 3 widgets").click();
  await workbench.button("View report with 3 widgets").click();
  await expect(pane().locator("[data-report-widget]")).toHaveCount(3);
  await page.waitForTimeout(1000);
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .exclude("nextjs-portal")
    .analyze();
  const serious = violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 5).join(" | ")}`);
  expect(serious).toEqual([]);
});

test("C22 a chat in the workspace has the dot menu: rename, archive, restore, delete and undo", async ({ page }) => {
  await workbench.say(COMPLETE);
  await page.getByRole("link", { name: "Workspace", exact: true }).click();
  await expect(page).toHaveURL(/\/workspace/);
  await workbench.button("Back to the sidebar menu").click();
  const act = async (chat: RegExp, item: string) => {
    await page.getByRole("button", { name: chat }).click();
    await page.getByRole("menuitem", { name: item, exact: true }).click();
  };
  await act(/^Actions for /, "Rename");
  await page.getByRole("textbox", { name: "Chat title" }).fill("Prices");
  await page.keyboard.press("Enter");
  const row = page.locator("[data-chat-row]").filter({ hasText: "Prices" });
  await expect(row).toBeVisible();
  await act(/^Actions for Prices/, "Archive");
  await expect(page.getByRole("list", { name: "Archived" }).locator(row)).toBeVisible();
  await act(/^Actions for Prices/, "Restore");
  await expect(page.getByRole("list", { name: "Archived" })).toHaveCount(0);
  await act(/^Actions for Prices/, "Delete");
  await expect(row).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(row).toBeVisible();
});

test("C23 the chat list looks the same on the chat page and in the workspace", async ({ page }) => {
  await workbench.say(COMPLETE);
  const look = () =>
    page.locator("[data-chat-row]").first().evaluate((row) => {
      const style = getComputedStyle(row);
      return [style.borderWidth, style.borderRadius, style.backgroundColor, row.clientHeight];
    });
  await page.getByRole("button", { name: "Chats", exact: true }).click();
  const chatPage = await look();
  expect(chatPage[0]).toBe("0px");
  await page.getByRole("link", { name: "Workspace", exact: true }).click();
  await expect(page).toHaveURL(/\/workspace/);
  await workbench.button("Back to the sidebar menu").click();
  expect(await look()).toEqual(chatPage);
});

test.describe("a guided report and the chat", () => {
  test("C19 the chat beside a guided report adds to it, with its economies and years", async ({ page }) => {
    await workbench.buildGuided();
    const before = await workbench.cards.count();
    const fields = (await workbench.json()).query;
    await page.getByRole("button", { name: "New chat" }).first().click();
    await workbench.say("Show life expectancy");
    await expect(page.getByText(/The economies and period of the report beside this chat were used/)).toBeVisible();
    await add("stats").click();
    await expect(workbench.cards).toHaveCount(before + 1);
    expect((await workbench.json()).query).toBe(fields);
  });

  test("C20 another guided report keeps the first one", async ({ page }) => {
    await workbench.say(OTHER);
    await add("line").click();
    await expect(card("line")).toContainText("Added to");
    await workbench.buildGuided();
    await page.goto("/reports");
    await expect(page.getByRole("button", { name: `Open ${OTHER}` })).toBeVisible();
  });
});
