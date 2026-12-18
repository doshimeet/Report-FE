// Trial page for the RAWGraphs charts: five statistical charts drawn from one sample table.
// Sample values only, made by a seeded generator; not real figures.

import Head from "next/head";
import { useMemo } from "react";

import { RawChartView, type RawChartId } from "@/components/ui/charts/raw-chart";

const REGIONS = ["East Asia", "Europe", "Latin America", "South Asia", "Sub-Saharan Africa"];

function sampleRows() {
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const normal = () => Math.sqrt(-2 * Math.log(random() || 1e-9)) * Math.cos(2 * Math.PI * random());
  return REGIONS.flatMap((region, r) =>
    Array.from({ length: 40 }, (_, i) => {
      const income = Math.round(Math.exp(7 + r * 0.45 + normal() * 0.6));
      return {
        region,
        economy: `${region} ${i + 1}`,
        growth: Math.round((2 + r * 0.5 + normal() * 1.6) * 10) / 10,
        income,
        lifeExpectancy: Math.round((58 + Math.log(income) * 1.6 + normal() * 3) * 10) / 10,
      };
    })
  );
}

const DATA_TYPES = { region: "string", economy: "string", growth: "number", income: "number", lifeExpectancy: "number" } as const;

const CHARTS: { id: RawChartId; title: string; mapping: Record<string, { value: string }> }[] = [
  { id: "boxplot", title: "Box plot: growth by region", mapping: { value: { value: "growth" }, group: { value: "region" } } },
  { id: "violinplot", title: "Violin: growth by region", mapping: { value: { value: "growth" }, group: { value: "region" } } },
  { id: "beeswarm", title: "Beeswarm: growth by region", mapping: { xValue: { value: "growth" }, series: { value: "region" }, color: { value: "region" } } },
  { id: "hexagonalBinning", title: "Hexbin: income against life expectancy", mapping: { x: { value: "income" }, y: { value: "lifeExpectancy" } } },
  { id: "contourPlot", title: "Contour: income against life expectancy", mapping: { x: { value: "income" }, y: { value: "lifeExpectancy" } } },
];

export default function RawGraphsTrialPage() {
  const rows = useMemo(() => sampleRows(), []);
  return (
    <>
      <Head>
        <title>RAWGraphs trial</title>
      </Head>
      <main className="mx-auto grid max-w-6xl gap-6 p-6 md:grid-cols-2">
        <h1 className="text-xl font-semibold md:col-span-2">RAWGraphs trial: statistical charts (sample values)</h1>
        {CHARTS.map((c) => (
          <section key={c.id} className="rounded-lg border p-3">
            <h2 className="mb-2 text-sm font-medium">{c.title}</h2>
            <div className="h-80">
              <RawChartView chart={c.id} rows={rows} dataTypes={DATA_TYPES} mapping={c.mapping} ariaLabel={c.title} />
            </div>
          </section>
        ))}
      </main>
    </>
  );
}
