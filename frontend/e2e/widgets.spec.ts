import { Workbench, WIDGETS, expect, expectInside, expectNoOverlap, test, type JsonWidget } from "./workbench";

const DATA_WIDGETS = WIDGETS.filter((w) => w.data);
const VISUALS = ["Bar chart", "Line chart", "Area chart", "Pie chart", "Stats card", "Table"] as const;

let workbench: Workbench;
test.beforeEach(async ({ page }) => {
  workbench = new Workbench(page);
  await workbench.openBlankCanvas();
});

async function only(): Promise<JsonWidget> {
  const widgets = await workbench.jsonWidgets();
  expect(widgets).toHaveLength(1);
  return widgets[0];
}

/** The left sidebar lists every type under Elements. Widgets is for combinations of them. */
const PANEL = "Elements";

for (const widget of WIDGETS) {
  test.describe(widget.label, () => {
    test("W01 can be added from its panel", async ({ page }) => {
      await page.getByRole("button", { name: PANEL, exact: true }).click();
      await page.getByRole("button", { name: `Add ${widget.label}`, exact: true }).click();
      const card = workbench.card(widget.title);
      await expect(card).toBeVisible();
      await workbench.makeReady(widget.label);
      await workbench.expectReady(card);
      await expect(workbench.content(card)).not.toContainText("could not be displayed");
      if (widget.data) await expect(workbench.content(card)).toContainText(/\d/);
      const json = await only();
      expect(json.widget_id).toBe(widget.id);
      expect(json.widget_instance_id).toBe(`${widget.id}-01`);
    });

    test("W02 can be dragged onto the canvas", async ({ page }) => {
      await page.getByRole("button", { name: PANEL, exact: true }).click();
      await page
        .getByRole("listitem")
        .filter({ has: page.getByRole("button", { name: `Add ${widget.label}`, exact: true }) })
        .dragTo(workbench.canvas, { targetPosition: { x: 400, y: 300 } });
      const card = workbench.card(widget.title);
      await expect(card).toBeVisible();
      await workbench.makeReady(widget.label);
      await workbench.expectReady(card);
      expect((await only()).widget_id).toBe(widget.id);
    });

    test("W03 can be edited on the card", async ({ page }) => {
      const card = await workbench.addReady(widget);
      await card.getByRole("button", { name: /^Edit:/ }).click();
      const editing = page.locator("[data-editing-widget] article");
      for (const [field, text] of [
        ["Title", "Edited title"],
        ["Source", "Edited source"],
      ]) {
        const box = page.locator("[data-editing-widget]").getByRole("textbox", { name: field, exact: true });
        await box.click();
        await box.fill(text);
        await box.blur();
      }
      await editing.getByRole("button", { name: /^Done editing/ }).click();
      await expect(workbench.card("Edited title")).toContainText("Edited source");
      const json = await only();
      expect(json).toMatchObject({ title: "Edited title", citation: "Edited source" });
    });

    test("W04 can be edited in the properties on the right", async ({ page }) => {
      const card = await workbench.addReady(widget);
      await workbench.select(card);
      const panel = await workbench.properties.boundingBox();
      expect(panel!.x + panel!.width).toBeCloseTo(page.viewportSize()!.width, 0);
      await workbench.properties.getByLabel("Title", { exact: true }).fill("From the panel");
      await expect(workbench.card("From the panel")).toBeVisible();
      // A widget has no description (owner request 2026-12-20).
      await expect(workbench.properties.getByLabel("Description", { exact: true })).toHaveCount(0);
    });

    test("W05 keeps its content inside at every size", async () => {
      await workbench.addReady(widget);
      await workbench.add(widget.label === "Table" ? "Pie chart" : "Table");
      await workbench.waitForReport();
      const card = workbench.card(widget.title);
      const widths: number[] = [];
      for (const size of ["Small", "Medium", "Large"]) {
        await workbench.menu(card, "Resize", size);
        await workbench.page.waitForTimeout(400);
        await expectInside(card);
        await expectNoOverlap(workbench.cards);
        widths.push((await card.boundingBox())!.width);
      }
      expect(widths[0]).toBeLessThan(widths[1]);
      expect(widths[1]).toBeLessThan(widths[2]);
    });

    test("W07 opens in a larger view with the same content", async ({ page }) => {
      const card = await workbench.addReady(widget);
      await workbench.menu(card, "Expand");
      const dialog = page.getByRole("dialog");
      await expect(dialog.getByText(widget.title).first()).toBeVisible();
      await expect(dialog.getByRole("region", { name: "Widget content" })).not.toContainText("could not be displayed");
      if (widget.data) {
        await expect(dialog.getByRole("region", { name: "Widget content" })).toContainText(/\d/);
      }
      await dialog.getByRole("button", { name: "Close the expanded view" }).click();
      await expect(dialog).toBeHidden();
      await expect(card).toBeVisible();
    });

    test("W08 can be hidden, which leaves it out of the printed report", async () => {
      const card = await workbench.addReady(widget);
      const printed = workbench.printed.locator("[data-print-widget]");
      await expect(printed).toHaveCount(1);
      await workbench.menu(card, "Hide");
      await expect(card.getByText("Hidden", { exact: true })).toBeVisible();
      await expect(printed).toHaveCount(0);
      await workbench.menu(card, "Show");
      await expect(card.getByText("Hidden", { exact: true })).toHaveCount(0);
      await expect(printed).toHaveCount(1);
    });

    test("W09 can be deleted and brought back", async () => {
      const card = await workbench.addReady(widget);
      await workbench.add(widget.label === "Table" ? "Pie chart" : "Table");
      await workbench.waitForReport();
      const before = await workbench.jsonWidgets();
      await workbench.menu(card, "Delete (undoable)");
      await expect(card).toHaveCount(0);
      expect(await workbench.jsonWidgets()).toHaveLength(1);
      // Undo is in the outline, shown with a selected page.
      await workbench.selectPage(1);
      await workbench.properties.getByRole("button", { name: "Undo", exact: true }).click();
      await expect(card).toBeVisible();
      expect(await workbench.jsonWidgets()).toEqual(before);
    });

    test("W14 copes with a very long and a blank title", async () => {
      const card = await workbench.addReady(widget);
      await workbench.select(card);
      const title = workbench.properties.getByLabel("Title", { exact: true });
      const long = "Income per person in a very long title that keeps going ".repeat(5).trim();
      await title.fill(long);
      await expectInside(workbench.card(long));
      await title.fill("Averyveryverylongwordwithoutanyspaces".repeat(5));
      await expectInside(workbench.cards.first());
      await title.fill("");
      await expect(workbench.card("Untitled widget")).toBeVisible();
    });
  });
}

test("W09 Undo is offered right after a widget is deleted", async ({ page }) => {
  const card = await workbench.addReady(WIDGETS[2]);
  await workbench.menu(card, "Delete (undoable)");
  await expect(card).toHaveCount(0);
  await page.getByRole("button", { name: /^Undo/ }).click();
  await expect(card).toBeVisible();
});

test("W06 resizing by dragging stays within the limits", async ({ page }) => {
  const card = await workbench.addReady(WIDGETS[2]);
  await workbench.select(card);
  const width = workbench.properties.getByLabel("Width", { exact: true });
  const height = workbench.properties.getByLabel("Height", { exact: true });
  const start = Number(await width.inputValue());
  const drag = async (dx: number, dy: number) => {
    const handle = page.locator('[data-resize-handle][data-axis="se"]');
    const box = (await handle.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + dx / 2, box.y + dy / 2, { steps: 5 });
    await page.mouse.move(box.x + dx, box.y + dy, { steps: 5 });
    await page.mouse.up();
  };
  await drag(-900, -700);
  const [minW, minH] = [Number(await width.getAttribute("min")), Number(await height.getAttribute("min"))];
  await expect(width).toHaveValue(String(minW));
  await expect(height).toHaveValue(String(minH));
  expect(minW).toBeLessThan(start);
  await drag(1200, 800);
  expect(Number(await width.inputValue())).toBeLessThanOrEqual(Number(await width.getAttribute("max")));
  expect(Number(await height.inputValue())).toBeLessThanOrEqual(Number(await height.getAttribute("max")));
  expect(Number(await width.inputValue())).toBeGreaterThan(minW);
});

test("W06 the content still fits at the smallest size allowed", async () => {
  const card = await workbench.addReady(WIDGETS[2]);
  await workbench.select(card);
  for (const name of ["Width", "Height"]) {
    const field = workbench.properties.getByLabel(name, { exact: true });
    await field.fill((await field.getAttribute("min"))!);
    await field.press("Enter");
  }
  await workbench.page.waitForTimeout(400);
  await expectInside(card);
  // And there is still room for the chart.
  expect(await workbench.content(card).evaluate((element) => element.clientHeight)).toBeGreaterThan(60);
});

for (const from of VISUALS) {
  test(`W10 ${from} keeps its data as every other visual`, async () => {
    const widget = WIDGETS.find((w) => w.label === from)!;
    const card = await workbench.addReady(widget);
    const rows = async () => {
      await workbench.select(card);
      const groups = workbench.properties.getByRole("group", { name: /^Row \d+$/ });
      return groups.evaluateAll((all) => all.map((g) => [...g.querySelectorAll("input")].map((i) => i.value)));
    };
    const before = await rows();
    expect(before.length).toBeGreaterThan(0);
    for (const to of [...VISUALS.filter((v) => v !== from), from]) {
      await workbench.menu(card, "Change visual", to);
      await expect(workbench.properties.getByText(`Widget type: ${to}`)).toBeVisible();
      expect(await rows(), `rows as ${to}`).toEqual(before);
      await expectInside(card);
    }
  });
}

for (const widget of WIDGETS.filter((w) => !(VISUALS as readonly string[]).includes(w.label))) {
  test(`W10 ${widget.label} does not offer another visual`, async ({ page }) => {
    const card = await workbench.addReady(widget);
    await card.getByRole("button", { name: /^More actions/ }).click();
    await expect(page.getByRole("menuitem", { name: "Change visual" })).toBeDisabled();
  });
}

for (const widget of DATA_WIDGETS) {
  const rowsOf = () => workbench.properties.getByRole("group", { name: /^Row \d+$/ });
  const label = widget.label === "Country map" ? "BRA" : "Added row";

  test(`W11 ${widget.label} follows its data rows`, async () => {
    const card = await workbench.addReady(widget);
    await workbench.select(card);
    // One row, then two, so each change shows in every type (a key figure shows only its first).
    while ((await rowsOf().count()) > 1) await workbench.properties.getByRole("button", { name: "Remove row 2", exact: true }).click();
    await rowsOf().first().getByRole("spinbutton").last().fill("4321");
    await expect(workbench.content(card)).toContainText("4,321");
    await workbench.properties.getByRole("button", { name: "Add row" }).click();
    await rowsOf().nth(1).getByLabel("Label").fill(label);
    await rowsOf().nth(1).getByRole("spinbutton").last().fill("8765");
    if (widget.label !== "Key figure") await expect(workbench.content(card)).toContainText("8,765");
    await workbench.properties.getByRole("button", { name: "Remove row 1", exact: true }).click();
    await expect(rowsOf()).toHaveCount(1);
    await expect(workbench.content(card)).toContainText("8,765");
    await expect(workbench.content(card)).not.toContainText("4,321");
  });

  for (const [name, value] of [
    ["zero", "0"],
    ["a negative number", "-1234.5"],
    ["a very large number", "987654321012345"],
    ["a small decimal", "0.00012"],
  ] as const) {
    test(`W12 ${widget.label} copes with ${name}`, async () => {
      const card = await workbench.addReady(widget);
      await workbench.select(card);
      const fields = workbench.properties.locator("#widget-content-editor").getByRole("spinbutton");
      const count = Math.min(await fields.count(), 6);
      for (let i = 0; i < count; i++) await fields.nth(i).fill(value);
      await expect(workbench.content(card)).not.toContainText(/NaN|Infinity|could not be displayed/);
      await expectInside(card);
    });
  }

  test(`W12 ${widget.label} copes with 50 rows, and long and blank labels`, async () => {
    const card = await workbench.addReady(widget);
    await workbench.select(card);
    await rowsOf().first().getByLabel("Label").fill("A very long label that never seems to end ".repeat(4));
    for (let n = await rowsOf().count(); n < 50; n++) {
      await workbench.properties.getByRole("button", { name: "Add row" }).click();
    }
    await expect(rowsOf()).toHaveCount(50);
    await expect(workbench.content(card)).not.toContainText(/NaN|Infinity|could not be displayed/);
    await expectInside(card);
  });

  test(`W13 ${widget.label} says so when it has no data`, async () => {
    const card = await workbench.addReady(widget);
    await workbench.select(card);
    while ((await rowsOf().count()) > 0) await workbench.properties.getByRole("button", { name: "Remove row 1", exact: true }).click();
    // No report was requested, so there is no query to name (R05 has one).
    await expect(workbench.content(card)).toHaveText(`There is no existing data in the ${widget.label.toLowerCase()}.`);
    await workbench.properties.getByRole("button", { name: "Add row" }).click();
    await expect(workbench.content(card)).not.toContainText("There is no existing data");
  });
}

test("W15 rich text sections can be added, formatted, reordered and deleted", async () => {
  const card = await workbench.addReady(WIDGETS[1]);
  await workbench.select(card);
  const editor = workbench.properties.locator("#widget-content-editor");
  const texts = editor.getByRole("textbox", { name: /^Text of section/ });
  const before = await texts.count();
  await editor.getByRole("button", { name: /^Add/ }).first().click();
  const menu = workbench.page.getByRole("menuitem").first();
  if (await menu.isVisible()) await menu.click();
  await expect(texts).toHaveCount(before + 1);
  await texts.last().fill("The last section");
  await expect(workbench.content(card)).toContainText("The last section");
  await editor.getByRole("button", { name: "Bold" }).click();
  await editor.getByRole("button", { name: new RegExp(`^Move section ${before + 1} up`) }).click();
  await expect(texts.nth(before - 1)).toHaveValue("The last section");
  await editor.getByRole("button", { name: new RegExp(`^(Delete|Remove) section ${before}\\b`) }).click();
  await expect(workbench.content(card)).not.toContainText("The last section");
  await expect(texts).toHaveCount(before);
});

test("W16 the map names the codes it cannot show", async () => {
  const card = await workbench.addReady(WIDGETS[10]);
  await workbench.select(card);
  const rows = workbench.properties.getByRole("group", { name: /^Row \d+$/ });
  while ((await rows.count()) > 1) await workbench.properties.getByRole("button", { name: "Remove row 2", exact: true }).click();
  await rows.first().getByLabel("Label").fill("KEN");
  await rows.first().getByLabel("Value").fill("2468");
  await expect(workbench.content(card)).toContainText("Kenya");
  await workbench.properties.getByRole("button", { name: "Add row" }).click();
  await rows.nth(1).getByLabel("Label").fill("QQQ");
  await expect(workbench.content(card).locator("p").filter({ hasText: "QQQ" })).toBeVisible();
});

test("W17 a proposed change is applied only when accepted", async ({ page }) => {
  const card = await workbench.addReady(WIDGETS[2]);
  const ask = async () => {
    await workbench.menu(card, "Refine with AI");
    await page.getByLabel("What should change?").fill("show it as a line chart");
    await page.getByRole("button", { name: "Propose a change" }).click();
    await expect(page.getByRole("heading", { name: /^Proposed change to/ })).toBeVisible();
  };
  const before = await only();
  await ask();
  await page.getByRole("button", { name: "Reject", exact: true }).click();
  expect(await only()).toEqual(before);
  await ask();
  await page.getByRole("button", { name: "Accept", exact: true }).click();
  expect((await only()).widget_id).toBe("line-chart");
});

test.describe("with a widget that cannot be drawn", () => {
  test.use({ allowErrors: true });

  test("W18 only that widget shows an error, and Retry restores it", async ({ page }) => {
    const table = await workbench.addReady(WIDGETS[9]);
    const bar = await workbench.addReady(WIDGETS[2]);
    // Formatting this one number fails, as a fault in the widget's own drawing would.
    await page.evaluate(() => {
      const format = Object.getOwnPropertyDescriptor(Intl.NumberFormat.prototype, "format")!;
      Object.assign(window, { restoreFormat: () => Object.defineProperty(Intl.NumberFormat.prototype, "format", format) });
      Object.defineProperty(Intl.NumberFormat.prototype, "format", {
        ...format,
        get() {
          const original = format.get!.call(this) as (value: number) => string;
          return (value: number) => {
            if (value === 13579) throw new Error("Test fault");
            return original(value);
          };
        },
      });
      document.head.append(Object.assign(document.createElement("style"), { textContent: "nextjs-portal{display:none}" }));
    });
    await workbench.select(table);
    await workbench.properties.locator("#widget-content-editor").getByRole("spinbutton").first().fill("13579");
    await expect(workbench.content(table)).toContainText("This widget could not be displayed.");
    await expect(workbench.content(bar)).not.toContainText("could not be displayed");
    await expect(workbench.properties).toBeVisible();
    await page.evaluate(() => (window as unknown as { restoreFormat: () => void }).restoreFormat());
    await workbench.content(table).getByRole("button", { name: "Retry" }).click();
    await expect(workbench.content(table)).toContainText("13,579");
  });
});
