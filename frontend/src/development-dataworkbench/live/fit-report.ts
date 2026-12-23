// Fits a report that was just made to its pages (owner request 2026-12-23): once its texts have the height of their
// words, the charts are made a little lower or higher, so no page is left with a gap a chart could have filled. The
// rules are in domain/page-fit.ts. It runs once for a new report: what the author then changes stays as it is.

import { computeLayout, pageContentHeight } from "@/development-dataworkbench/domain/layout";
import { fitWidgets, uncut } from "@/development-dataworkbench/domain/page-fit";
import { sectionOf } from "@/development-dataworkbench/domain/report-sections";
import { widgetHeight, type WidgetModel } from "@/development-dataworkbench/domain/widget";
import { useDraftStore } from "@/development-dataworkbench/state/draft-store";
import { useViewStore } from "@/development-dataworkbench/state/view-store";
import type { PagePlan } from "@/development-dataworkbench/state/request-store";

/** How long the heights must stay the same before the pages are fitted, and the longest wait. PROPOSED (R-35). */
const STILL_MS = 250;
const LONGEST_MS = 2500;

const heights = () => useDraftStore.getState().widgets.map((widget) => `${widget.id}:${widgetHeight(widget)}`).join();

/** Waits until the canvas has measured its texts. */
async function measured() {
  const until = Date.now() + LONGEST_MS;
  let last = "";
  while (Date.now() < until) {
    await new Promise((done) => setTimeout(done, STILL_MS));
    const now = heights();
    if (now === last) return;
    last = now;
  }
}

// The heights given here are not the author's, so a report opened again in the guided flow has the heights from
// before. The API keeps one height a widget, so the two are kept in this browser, for the latest reports.
const FITTED_KEY = "atlas-fitted-heights";
const MOST_KEPT = 40;
type Fitted = Record<string, Record<string, [before: number, after: number]>>;

function kept(): Fitted {
  try {
    return JSON.parse(localStorage.getItem(FITTED_KEY) ?? "{}") as Fitted;
  } catch {
    return {};
  }
}

function keep(reportId: string, from: readonly WidgetModel[], to: readonly WidgetModel[]) {
  // A page fitted before has its first height still.
  const before = new Map(from.map((widget) => [widget.id, heightBeforeFit(reportId, widget)]));
  const changed = to.flatMap((widget) => {
    const was = before.get(widget.id);
    return was === undefined || was === widgetHeight(widget) ? [] : [[widget.id, [was, widgetHeight(widget)]] as const];
  });
  const { [reportId]: earlier, ...others } = kept();
  if (changed.length === 0) return;
  try {
    const all = [...Object.entries(others).slice(1 - MOST_KEPT), [reportId, { ...earlier, ...Object.fromEntries(changed) }]];
    localStorage.setItem(FITTED_KEY, JSON.stringify(Object.fromEntries(all)));
  } catch {
    // Not kept: the guided flow then shows the heights as sizes of their own.
  }
}

/** The height of a widget before its page was fitted, or the one it has when the author changed it since. */
export function heightBeforeFit(reportId: string, widget: WidgetModel): number {
  const height = widgetHeight(widget);
  const [before, after] = kept()[reportId]?.[widget.id] ?? [height, height];
  return after === height ? before : height;
}

/** How much of each widget is out of sight on the canvas. A table is as long as its data and is scrolled, so it is left out. */
function cutOff(widgets: readonly WidgetModel[]): Map<string, number> {
  return new Map(
    widgets.flatMap(({ id }) => {
      const node = document.querySelector(`.react-flow__node[data-id="${CSS.escape(id)}"]`);
      const body = node?.querySelector(".widget-inset");
      if (!body || node?.querySelector('[data-element="table"]')) return [];
      const short = body.scrollHeight - body.clientHeight;
      return short > 0 ? [[id, short] as const] : [];
    })
  );
}

/** `plan`: what the report was made from. A widget whose height was chosen there keeps it. */
export async function fitReport(reportId: string, plan?: PagePlan): Promise<void> {
  if (plan?.freeform) return;
  const ids = () => useDraftStore.getState().widgets.map(({ id }) => id).join();
  const before = ids();
  await measured();
  // A widget added, moved or removed in the meantime is the author at work: the pages are left to them.
  if (ids() !== before) return;
  const { widgets, orientation } = useDraftStore.getState();
  if (useViewStore.getState().layoutMode !== "multi" || widgets.length === 0) return;
  const chosen = plan?.widgets ?? [];
  const own = widgets.filter((widget) => !sectionOf(widget));
  const fixed = new Set(own.flatMap(({ id }, at) => (chosen[at]?.height !== undefined ? [id] : [])));
  const fitted = fitWidgets(widgets, pageContentHeight(orientation), fixed);
  const laidOut = (list: typeof widgets) => computeLayout(list, "multi", { orientation });
  if (fitted.some((widget, at) => widget !== widgets[at]) && laidOut(fitted).pageCount <= laidOut(widgets).pageCount) useDraftStore.setState({ widgets: fitted });
  // The widgets take their new heights before what they still cut off is read.
  await new Promise((done) => setTimeout(done, STILL_MS));
  if (ids() !== before) return;
  const now = useDraftStore.getState().widgets;
  const shown = uncut(now, cutOff(now.filter((widget) => !sectionOf(widget) && !fixed.has(widget.id))), (list) =>
    JSON.stringify(laidOut(list).pages.map((page) => page.widgetIds))
  );
  if (shown.some((widget, at) => widget !== now[at])) useDraftStore.setState({ widgets: shown });
  keep(reportId, widgets, shown);
}
