import { useMemo, useState } from "react";

import { NO_SHAPE, iso3ForShape } from "@/development-dataworkbench/domain/geo-codes";
import { binOf, findTile, mapBins } from "@/development-dataworkbench/domain/tile-map";
import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";
import { ChartDataTable } from "@/components/ui/charts/chart-data-table";
import { GeoMap, type GeoMapValue } from "@/components/ui/charts/geo-map";

const t = messages.charts;

// Country names come from the browser (Intl), so no country list is kept in code.
const regionNames =
  typeof Intl !== "undefined" && "DisplayNames" in Intl
    ? new Intl.DisplayNames(["en"], { type: "region" })
    : null;

function countryName(iso2: string, fallback: string) {
  try {
    return regionNames?.of(iso2) ?? fallback;
  } catch {
    return fallback;
  }
}

// Country map: each row's label is an economy code (ISO3 or ISO2) and its value shades that
// country. The map opens zoomed to the countries with data; a switch shows the whole world. Codes
// that are unknown, or economies too small to draw at this scale, are named under the map and stay
// in the data table (R-06).
export function MapWidgetBody({
  widget,
  stack = false,
}: {
  widget: WidgetModel;
  /** Stacked in a flex column (the API's map): each part takes the height it needs, see GeoMap. */
  stack?: boolean;
}) {
  const { content } = widget;
  const data = content.type === "map" ? content.data : null;
  const label = widget.title || messages.widget.untitled;
  const [world, setWorld] = useState(false);

  const view = useMemo(() => {
    if (!data) return null;
    const known = new Map<string, { code: string; name: string; value: number }>();
    const missing: string[] = [];
    for (const row of data) {
      const code = row.label.trim();
      if (!code) continue;
      const tile = findTile(code);
      if (!tile) {
        missing.push(code.toUpperCase());
        continue;
      }
      const name = countryName(tile.iso2, tile.iso3);
      if (NO_SHAPE.has(tile.iso3)) missing.push(name);
      known.set(tile.iso3, { code: tile.iso3, name, value: row.value });
    }
    const bins = mapBins([...known.values()].map((v) => v.value));
    const values: GeoMapValue[] = [...known.entries()]
      .filter(([iso3]) => !NO_SHAPE.has(iso3))
      .map(([key, v]) => ({ key, ...v, bin: binOf(v.value, bins) }));
    const tableRows = data
      .filter((row) => row.label.trim())
      .map((row) => {
        const tile = findTile(row.label);
        const name = tile ? t.mapTile(countryName(tile.iso2, tile.iso3), tile.iso3) : row.label;
        return [name, row.value] as (string | number)[];
      });
    return { values, bins, missing, tableRows };
  }, [data]);

  if (!view) return null;

  return (
    <div className={stack ? "flex flex-1 flex-col gap-2" : "flex h-full min-h-56 flex-col gap-2"}>
      <div
        role="radiogroup"
        aria-label={t.mapViewLabel}
        className="nodrag flex w-fit items-center rounded-sm bg-page p-0.5 text-xs in-data-[print-report]:hidden"
      >
        {[
          { on: !world, text: t.mapViewData, set: () => setWorld(false) },
          { on: world, text: t.mapViewWorld, set: () => setWorld(true) },
        ].map((option) => (
          <button
            key={option.text}
            type="button"
            role="radio"
            aria-checked={option.on}
            onClick={option.set}
            className={`rounded-button px-3 py-1 font-semibold focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring ${
              option.on ? "bg-chosen text-white" : "text-ink-muted hover:text-ink"
            }`}
          >
            {option.text}
          </button>
        ))}
      </div>
      <div className={stack ? "flex flex-1 flex-col" : "min-h-0 flex-1"}>
        <GeoMap
          stack={stack}
          values={view.values}
          bins={view.bins}
          shapeKey={iso3ForShape}
          zoomToData={!world}
          ariaLabel={t.mapLabel(label)}
          labels={{
            loading: t.mapLoading,
            failed: t.mapFailed,
            noData: t.mapNoData,
            legend: t.mapLegend,
            hint: t.mapHint,
            country: t.mapTile,
          }}
        />
      </div>
      {view.missing.length ? (
        <p className="text-xs text-ink-muted">{t.mapNotOnGrid(view.missing.join(", "))}</p>
      ) : null}
      <ChartDataTable
        caption={t.tableCaption(label)}
        headers={[t.mapCountryHeader, t.valueHeader]}
        rows={view.tableRows}
      />
    </div>
  );
}
