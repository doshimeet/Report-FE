// Pure TypeScript: no React, no strings (R-28, R-23).
//
// How the parts of a report fill its pages (owner request 2026-12-23): sections and widgets run on from page to
// page, with no page begun while the one before has room. A chart that would just miss a page is made a little
// lower to go on it, and the charts of a page with a little room left take that room. Nothing is squeezed: a part
// keeps most of its height, and a text always has the height of its words. All the numbers are PROPOSED (R-35).

import { MAX_WIDGET_HEIGHT, PAGE_WIDTH, WIDGET_GAP, fitsContent, isElement, type WidgetModel } from "./widget";
import { widgetHeight, widgetWidth } from "./widget";
import { sectionOf } from "./report-sections";

/** The share of its height a part can give up, and the share it can grow by. */
export interface Give {
  less: number;
  more: number;
}
export const NO_GIVE: Give = { less: 0, more: 0 };
/** A chart or a map alone redraws at any height. */
export const CHART_GIVE: Give = { less: 0.25, more: 0.2 };
/** A widget of several elements has text in it as well, which needs its room. */
export const CARD_GIVE: Give = { less: 0.15, more: 0.2 };
/** No part is made lower than this to fit. */
const LEAST = 260;
/** The step in which a height is tried. */
const STEP = 20;

export interface FitItem {
  id: string;
  width: number;
  height: number;
  give: Give;
  /** Starts a new page, as the author asked. */
  startsPage?: boolean;
  startsRow?: boolean;
}

export interface FittedPage<T extends FitItem> {
  /** The items in their order, each at the height it has on the page. */
  items: T[];
}

interface Row<T> {
  items: T[];
  height: number;
  least: number;
  most: number;
  startsPage: boolean;
}

const leastOf = ({ height, give }: FitItem) => Math.min(height, Math.max(LEAST, height * (1 - give.less)));

function rowsOf<T extends FitItem>(items: readonly T[]): Row<T>[] {
  const rows: Row<T>[] = [];
  let used = 0;
  for (const item of items) {
    const row = rows.at(-1);
    // Three thirds and their gaps can come to a hair over the page.
    if (row && !item.startsPage && !item.startsRow && used + WIDGET_GAP + item.width <= PAGE_WIDTH + 0.001) {
      row.items.push(item);
      used += WIDGET_GAP + item.width;
    } else {
      rows.push({ items: [item], height: 0, least: 0, most: 0, startsPage: rows.length > 0 && item.startsPage === true });
      used = item.width;
    }
  }
  for (const row of rows) {
    row.height = Math.max(...row.items.map(({ height }) => height));
    row.least = Math.max(...row.items.map(leastOf));
    // A row grows with the parts that make it as high as it is.
    row.most = Math.min(...row.items.filter(({ height }) => height === row.height).map(({ height, give }) => height * (1 + give.more)));
  }
  return rows;
}

const total = (rows: readonly Row<unknown>[], of: "height" | "least") => rows.reduce((sum, row) => sum + row[of], (rows.length - 1) * WIDGET_GAP);

/** The rows of one page at the heights that fill it. The last page of the report is not stretched. */
function settled<T extends FitItem>(rows: Row<T>[], capacity: number, last: boolean): T[] {
  const over = total(rows, "height") - capacity;
  const room = (row: Row<T>) => (over > 0 ? row.height - row.least : row.most - row.height);
  const give = rows.reduce((sum, row) => sum + room(row), 0);
  const share = give > 0 && (over > 0 || !last) ? Math.min(1, Math.abs(over) / give) : 0;
  return rows.flatMap((row) => {
    const height = Math.floor(row.height + (over > 0 ? -1 : 1) * room(row) * share);
    return row.items.map((item) => {
      const wanted = height < row.height ? Math.min(item.height, height) : item.height === row.height ? height : item.height;
      return wanted === item.height ? item : { ...item, height: wanted };
    });
  });
}

export function fitPages<T extends FitItem>(items: readonly T[], capacity: number = MAX_WIDGET_HEIGHT): FittedPage<T>[] {
  const pages: Row<T>[][] = [];
  for (const row of rowsOf(items)) {
    const page = pages.at(-1);
    // A page already at its least takes no more.
    if (page && !row.startsPage && total([...page, row], "least") <= capacity) page.push(row);
    else pages.push([row]);
  }
  return pages.map((rows, at) => ({ items: settled(rows, capacity, at === pages.length - 1 || pages[at + 1][0].startsPage) }));
}

const giveOf = (widget: WidgetModel): Give =>
  sectionOf(widget) || fitsContent(widget) ? NO_GIVE : isElement(widget.content.kind) ? CHART_GIVE : CARD_GIVE;

/**
 * Gives the widgets that are cut off the height they are short of, as far as their page has it free (owner request
 * 2026-12-23). `short`: how much each one lacks. `pagesOf` lays the widgets out and names the page of each, which
 * no widget may leave for it.
 */
export function uncut(widgets: readonly WidgetModel[], short: ReadonlyMap<string, number>, pagesOf: (widgets: WidgetModel[]) => string): WidgetModel[] {
  let out = [...widgets];
  const pages = pagesOf(out);
  out.forEach((widget, at) => {
    for (let more = Math.min(short.get(widget.id) ?? 0, MAX_WIDGET_HEIGHT - widgetHeight(widget)); more >= STEP; more -= STEP) {
      const taller = out.map((one, n) => (n === at ? { ...one, height: Math.ceil(widgetHeight(widget) + more) } : one));
      if (pagesOf(taller) !== pages) continue;
      out = taller;
      break;
    }
  });
  return out;
}

/** The widgets of a report at the heights that fill its pages. `fixed` keep theirs, as where the author chose it.
 *  Hidden widgets keep theirs too. */
export function fitWidgets(widgets: readonly WidgetModel[], capacity: number, fixed: ReadonlySet<string>): WidgetModel[] {
  const items = widgets.map((widget) => ({
    id: widget.id,
    width: widgetWidth(widget),
    height: widgetHeight(widget),
    give: widget.hidden || fixed.has(widget.id) ? NO_GIVE : giveOf(widget),
    startsPage: widget.pageBreakBefore,
    startsRow: widget.rowBreakBefore,
  }));
  const heights = new Map(fitPages(items, capacity).flatMap((page) => page.items.map(({ id, height }) => [id, height] as const)));
  return widgets.map((widget) => {
    const height = heights.get(widget.id) ?? widgetHeight(widget);
    return height === widgetHeight(widget) ? widget : { ...widget, height };
  });
}
