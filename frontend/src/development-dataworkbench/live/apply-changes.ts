// The changes a chat reply proposes, made on the canvas when the author applies them (owner request
// 2026-12-21). They go the way of the author's own edits, so they are saved, and undone, like them.

import { EMPTY_REQUEST, formatEconomies, parseIndicators, type RequestFields } from "@/development-dataworkbench/domain/request";
import { messages } from "@/development-dataworkbench/platform/messages";
import type { ApiChange, ChartContent, CombinedContent } from "@/development-dataworkbench/services";
import { useDraftStore } from "@/development-dataworkbench/state/draft-store";
import { useRequestStore, type PagePlan } from "@/development-dataworkbench/state/request-store";
import { namesOfCodes } from "@/development-dataworkbench/domain/tile-map";

import { change, editRequestAnswers, openReport, periodText, refine, renameReport, useLive } from "./backend";
import { withElement } from "./LiveWidget";

const c = messages.chatPage.changes;

const onCanvas = (id: string) => useDraftStore.getState().widgets.find((widget) => widget.id === id);

/** The chart a change is about, as the canvas has it now. */
function chartOf(change: Extract<ApiChange, { action: "chart_type" }>): ChartContent | null {
  const widget = onCanvas(change.widget_id);
  if (!widget || !("api" in widget.content)) return null;
  const { type, content } = widget.content.api;
  if (change.element === null) return type === "chart" ? (content as ChartContent | null) : null;
  const element = type === "combined" ? (content as CombinedContent | null)?.elements[change.element] : undefined;
  return element?.type === "chart" ? (element.content as ChartContent | null) : null;
}

/** True when the report on the canvas is as the change would make it. */
export function isMade(one: ApiChange): boolean {
  if (one.action === "chart_type") return chartOf(one)?.chart_type === one.value;
  if (one.action === "rename") return onCanvas(one.widget_id)?.title === one.value;
  if (one.action === "remove") return onCanvas(one.widget_id) === undefined;
  return one.action === "rename_report" && useLive.getState().report?.title === one.value;
}

/** Makes one change. Gives why it could not, or null. */
async function make(one: Exclude<ApiChange, { action: "request" }>): Promise<string | null> {
  if (isMade(one)) return null;
  const notice = (made: boolean) => (made ? null : (useLive.getState().notice ?? c.failed));
  if (one.action === "rename_report") return notice(await renameReport(one.value));
  const widget = onCanvas(one.widget_id);
  if (!widget || !("api" in widget.content)) return c.gone;
  switch (one.action) {
    case "rename":
      useDraftStore.getState().updateWidget(widget.id, { title: one.value });
      return null;
    case "remove":
      useDraftStore.getState().removeWidgets([widget.id]);
      return null;
    case "rewrite":
      return notice(await refine(widget.id, one.value));
    case "chart_type": {
      const chart = chartOf(one);
      if (!chart) return c.gone;
      if (!chart.allowed_chart_types.includes(one.value)) return c.notOffered;
      const next = { ...chart, chart_type: one.value };
      const { content } = widget.content.api;
      change(widget.id, { content: one.element === null ? next : withElement(content as CombinedContent, one.element, next) });
      return null;
    }
  }
}

/** Makes the changes to the widgets and the title of a report, in their order. Gives why one could not be made, or null. */
export async function applyChanges(changes: readonly ApiChange[], reportId: string | null): Promise<string | null> {
  if (reportId && useLive.getState().report?.id !== reportId && !(await openReport(reportId))) return useLive.getState().notice ?? c.failed;
  for (const one of changes) {
    const reason = one.action === "request" ? null : await make(one);
    if (reason) return reason;
  }
  return null;
}

/** The request and the pages of the open report with what the changes say, to build a new report from. Null when no change is of that kind. */
export function changedRequest(changes: readonly ApiChange[]): { fields: RequestFields; plan: PagePlan } | null {
  const asked = changes.filter((one) => one.action === "request");
  if (asked.length === 0 || !useLive.getState().report) return null;
  // The guided flow's own way to start from a report: its answers and its widgets.
  editRequestAnswers();
  const { answers, structures, sections, layout, freeform, templates } = useRequestStore.getState();
  const fields = { ...EMPTY_REQUEST, ...answers };
  fields.economies = formatEconomies(namesOfCodes(fields.economies.split(", ")));
  for (const one of asked) {
    if (one.period) fields.period = periodText(one.period);
    if (one.economies) {
      fields.economies = formatEconomies(namesOfCodes(one.economies));
      // A comparison needs two economies or more.
      if (one.economies.length < 2 && fields.reportTypeId === "comparative-analysis") fields.reportTypeId = "country-profile";
    }
  }
  // The request keeps its words and says what it covers now, since they may name another period.
  fields.request = `${fields.request.split(c.scopeStart)[0].trimEnd()}\n\n${c.scopeStart}${fields.economies}, ${fields.period}.`;
  const known = new Set(parseIndicators(fields.indicators));
  const widgets = (structures ?? []).filter((widget) => widget.elements.every(({ indicator }) => indicator === null || known.has(indicator)));
  const kept = sections ? { sections } : {};
  return {
    fields,
    plan:
      widgets.length > 0
        ? { templates: [], widgets, layout, freeform, ...kept }
        : { templates: templates ?? [], layout, freeform: templates === null || freeform, ...kept },
  };
}

