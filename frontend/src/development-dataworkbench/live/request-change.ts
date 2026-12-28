// A change to the guided report asked for in words (owner request 2026-12-22). The form's answers go to
// the API as they are (POST /requests/widgets) and come back changed; nothing is stored there.

import { formatEconomies, formatIndicators, formatMonths, formatPeriod, monthsIn, parseEconomies, parseIndicators, parsePeriod, type RequestFields } from "@/development-dataworkbench/domain/request";
import { MAP_TILES, economyName, tileForName } from "@/development-dataworkbench/domain/tile-map";
import type { WidgetStructure } from "@/development-dataworkbench/domain/widget-structure";
import { changeWidgets } from "@/development-dataworkbench/services";
import type { FormPlan } from "@/development-dataworkbench/services/types";

import { apiElement, elementKindOf } from "./designs";

/** The longest wait, in milliseconds: the model has 30 seconds, and names are looked up after it. PROPOSED (R-35). */
const LONGEST = 60_000;

export function periodOf(text: string): FormPlan["period"] {
  const months = monthsIn(text);
  if (months) return { from: months.from, to: months.to, from_month: months.fromMonth, to_month: months.toMonth };
  const { from, to } = parsePeriod(text);
  return from === null ? null : { from, to: to ?? from };
}

export interface RequestChange {
  changed: boolean;
  text: string;
  fields: Pick<RequestFields, "economies" | "indicators" | "period">;
  widgets: WidgetStructure[];
}

export async function changeRequest(text: string, fields: RequestFields, widgets: readonly WidgetStructure[]): Promise<RequestChange> {
  const economies = parseEconomies(fields.economies).map((name) => ({ code: tileForName(name)?.iso3 ?? name, name }));
  const reply = await changeWidgets(
    {
      text,
      request: fields.request,
      economies,
      indicators: parseIndicators(fields.indicators),
      period: periodOf(fields.period),
      widgets: widgets.map(({ id, title, elements }) => ({
        id,
        title,
        elements: elements.map(({ type: kind, indicator, topic }) => ({ ...apiElement(kind), indicator, ...(topic ? { topic } : {}) })),
      })),
    },
    AbortSignal.timeout(LONGEST)
  );
  // The form names an economy as its own list does, so the picker shows it as chosen. World Bank names can
  // hold a comma, which parts two names here.
  const nameOf = ({ code, name }: { code: string; name: string }) => {
    const held = economies.find((one) => one.code === code)?.name;
    const tile = MAP_TILES.find((one) => one.iso3 === code);
    return held ?? (tile ? economyName(tile.iso2, tile.iso3) : name.includes(",") ? code : name);
  };
  const { period } = reply;
  return {
    changed: reply.changed,
    text: reply.text,
    fields: {
      economies: formatEconomies(reply.economies.map(nameOf)),
      indicators: formatIndicators(reply.indicators),
      period: !period
        ? fields.period
        : period.from_month && period.to_month
          ? formatMonths({ from: period.from, to: period.to, fromMonth: period.from_month, toMonth: period.to_month })
          : formatPeriod(period.from, period.to),
    },
    widgets: reply.widgets.map(({ id, title, elements }) => ({
      // Its own width and height are not part of the request, so they stay as they were.
      ...widgets.find((widget) => widget.id === id),
      id: id ?? crypto.randomUUID(),
      title,
      elements: elements.map(({ indicator, ...element }) => ({
        type: elementKindOf(element),
        indicator: element.type === "image" ? null : indicator,
        ...(element.topic ? { topic: element.topic } : {}),
      })),
    })),
  };
}
