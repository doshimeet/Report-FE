import type { ReactNode } from "react";

import { iso3ForShape } from "@/atlas/domain/geo-codes";
import { binOf, economyName, findTile, mapBins } from "@/atlas/domain/tile-map";
import { messages } from "@/atlas/platform/messages";
import type { Mark, ScatterChartContent, SnapshotChartContent } from "@/atlas/services";
import { GeoMap } from "@/components/ui/charts/geo-map";
import { PieChartView } from "@/components/ui/charts/pie-chart";
import { ScatterChartView } from "@/components/ui/charts/scatter-chart";

const m = messages.widgetSetup;
const g = messages.charts;

function displayName(code: string) {
  const tile = findTile(code);
  return tile ? economyName(tile.iso2, code) : code;
}

function EvidenceTable({ headers, rows }: { headers: string[]; rows: ReactNode[][] }) {
  return (
    <details data-print-hide className="nodrag rounded-md border border-border px-2 text-xs">
      <summary className="cursor-pointer py-1.5 font-semibold">{m.values}</summary>
      <div className="max-h-36 overflow-auto">
        <table className="w-full">
          <thead><tr>{headers.map((header, index) => <th className="px-1.5 text-start" scope="col" key={index}>{header}</th>)}</tr></thead>
          <tbody>
            {rows.map((row, i) => (
              <tr className="border-t border-border" key={i}>
                {row.map((cell, index) => <td className="px-1.5 py-1" key={index}>{cell}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export function LiveDataChart({ content, label, figure, showEvidence = true, interactive = true }: {
  content: SnapshotChartContent | ScatterChartContent; label: string; figure: (mark: Mark) => ReactNode;
  showEvidence?: boolean; interactive?: boolean;
}) {
  if (content.chart_type === "scatter") {
    const xTitle = [content.x.title, content.x.unit].filter(Boolean).join(" · ");
    const yTitle = [content.y.title, content.y.unit].filter(Boolean).join(" · ");
    return (
      <div className="flex h-full min-h-52 flex-col gap-2">
        <div className="min-h-32 flex-1">
          <ScatterChartView ariaLabel={label} xLabel={xTitle} yLabel={yTitle} interactive={interactive}
            data={content.points.map(({ name, period, x, y }) => ({ label: `${name}, ${period}`, x, y }))} />
        </div>
        <div className="grid gap-0.5 text-xs text-ink-muted">
          <span>{m.x} · {xTitle}</span>
          <span>{m.y} · {yTitle}</span>
          {showEvidence && content.unmatched > 0 && <span>{m.matchedRows(content.unmatched)}</span>}
        </div>
        {showEvidence && <EvidenceTable headers={[m.economy, m.year, content.x.title, content.y.title]}
          rows={content.points.map(({ name, period, x_value, y_value }) => [name, period, figure(x_value), figure(y_value)])} />}
      </div>
    );
  }
  const title = [content.y.title, content.y.unit, content.items[0]?.period].filter(Boolean).join(" · ");
  const bins = mapBins(content.items.map((item) => item.number));
  return (
    <div className="flex h-full min-h-52 flex-col gap-2">
      <div className="min-h-32 flex-1">
        {content.chart_type === "pie" ? (
          <PieChartView ariaLabel={label} interactive={interactive} data={content.items.map((item) => ({ label: item.name, value: item.number }))} />
        ) : (
          <GeoMap values={content.items.map((item) => ({
            key: item.economy, code: item.economy, name: item.name, value: item.number, bin: binOf(item.number, bins),
          }))} bins={bins} shapeKey={iso3ForShape} zoomToData ariaLabel={label} interactive={interactive}
            labels={{ loading: g.mapLoading, failed: g.mapFailed, noData: g.mapNoData, legend: g.mapLegend,
              hint: g.mapHint, country: g.mapTile }} />
        )}
      </div>
      {(showEvidence ? title : content.y.unit) && <p className="text-xs text-ink-muted">{showEvidence ? title : content.y.unit}</p>}
      {showEvidence && content.chart_type === "pie" && <p className="text-xs text-ink-muted">{m.shareOfSelection}</p>}
      {showEvidence && content.missing.length ? (
        <p className="text-xs text-ink-muted">{m.missingEconomies(content.missing.map(displayName).join(", "))}</p>
      ) : null}
      {showEvidence && <EvidenceTable headers={[m.economy, m.year, content.y.title]}
        rows={content.items.map(({ name, period, value }) => [name, period, figure(value)])} />}
    </div>
  );
}
