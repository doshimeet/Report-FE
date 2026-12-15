import { create } from "zustand";
import type { StudioContent } from "@/atlas/domain/studio-widget";
import { economyName, findTile } from "@/atlas/domain/tile-map";
import type { ApiWidget, ChartContent, KpiContent, TableContent } from "@/atlas/services";

export const useStudioChoices = create<{ values: Record<string, string>; choose: (id: string, value: string) => void }>((set) => ({
  values: {},
  choose: (id, value) => set(({ values }) => ({ values: { ...values, [id]: value } })),
}));

export function filterWidget(api: ApiWidget, filter: StudioContent, value: string): ApiWidget {
  if (!value || !api.content) return api;
  const period = filter.field === "period";
  const tile = period ? undefined : findTile(value);
  const terms = [value, ...(tile ? [tile.iso3, tile.iso2, economyName(tile.iso2, tile.iso3)] : [])].map((term) => term.toLowerCase());
  const match = (...values: string[]) => values.some((candidate) => terms.includes(candidate.toLowerCase()));
  if (api.type === "table") {
    const content = api.content as TableContent;
    const key = period ? "period" : "economy";
    return { ...api, content: { ...content, rows: content.rows.filter((row) => match(String(row[key] ?? ""))) } };
  }
  if (api.type === "kpi") {
    const content = api.content as KpiContent;
    return { ...api, content: { ...content, items: content.items.filter((item) => period ? match(item.period)
      : match(item.label.replace(/, [^,]*$/, ""), ...(api.plan?.economies.length === 1 ? api.plan.economies : []))) } };
  }
  if (api.type !== "chart") return api;
  const content = api.content as ChartContent;
  if (content.chart_type === "scatter") {
    return { ...api, content: { ...content, points: content.points.filter((point) => period ? match(point.period) : match(point.economy, point.name)) } };
  }
  if ("items" in content) {
    return { ...api, content: { ...content, items: content.items.filter((item) => period ? match(item.period) : match(item.economy, item.name)) } };
  }
  return { ...api, content: { ...content, series: period
    ? content.series.map((series) => ({ ...series, points: series.points.filter((point) => match(point.x)) })).filter((series) => series.points.length)
    : content.series.filter((series) => match(series.name, series.economy ?? "")) } };
}
