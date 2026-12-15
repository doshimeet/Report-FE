// SAMPLE DATA ONLY (R-37). These numbers are invented for the scaffold. They are not production
// data and do not come from any source.

import type { CategoryDatum, ScatterDatum, WidgetModel } from "@/development-dataworkbench/domain/widget";

export const SAMPLE_CITATION = "Sample data, not production";

export const sampleBarData: CategoryDatum[] = [
  { label: "Sample A", value: 42 },
  { label: "Sample B", value: 67 },
  { label: "Sample C", value: 35 },
  { label: "Sample D", value: 81 },
  { label: "Sample E", value: 54 },
];

export const sampleScatterData: ScatterDatum[] = [
  { label: "Sample 1", x: 10, y: 22 },
  { label: "Sample 2", x: 18, y: 31 },
  { label: "Sample 3", x: 25, y: 28 },
  { label: "Sample 4", x: 33, y: 46 },
  { label: "Sample 5", x: 41, y: 52 },
  { label: "Sample 6", x: 48, y: 49 },
  { label: "Sample 7", x: 57, y: 66 },
  { label: "Sample 8", x: 64, y: 71 },
];

export const samplePieData: CategoryDatum[] = [
  { label: "Sample A", value: 38 },
  { label: "Sample B", value: 27 },
  { label: "Sample C", value: 21 },
  { label: "Sample D", value: 14 },
];

export const sampleSeriesData: CategoryDatum[] = [
  { label: "2019", value: 31 },
  { label: "2020", value: 28 },
  { label: "2021", value: 34 },
  { label: "2022", value: 39 },
  { label: "2023", value: 44 },
];

/** The key figure: one value, labelled with its period. */
export const sampleStatData: CategoryDatum[] = [{ label: "2023", value: 44 }];

/** Invented values for a stats card (R-37: sample data): four figures, one per tile. */
export const sampleStatsData: CategoryDatum[] = [
  { label: "2020", value: 38 },
  { label: "2021", value: 41 },
  { label: "2022", value: 43 },
  { label: "2023", value: 44 },
];

/** Invented values for the country tile map (R-37: sample data). Labels are ISO3 economy codes. */
export const sampleMapData: CategoryDatum[] = [
  { label: "KEN", value: 5.6 },
  { label: "UGA", value: 5.3 },
  { label: "TZA", value: 5.1 },
  { label: "ETH", value: 7.2 },
  { label: "RWA", value: 8.2 },
  { label: "NGA", value: 2.9 },
  { label: "GHA", value: 3.1 },
  { label: "ZAF", value: 0.7 },
  { label: "EGY", value: 3.8 },
  { label: "IND", value: 7.0 },
  { label: "BRA", value: 2.9 },
  { label: "DEU", value: 0.3 },
];

/** Two widgets so the canvas is not empty on first load. */
export const initialWidgets: WidgetModel[] = [
  {
    id: "sample-bar",
    position: { x: 40, y: 40 },
    size: "half",
    title: "Sample bar chart",
    description: "Invented values, used to try out the editor.",
    citation: SAMPLE_CITATION,
    content: { kind: "bar", data: sampleBarData },
    isSample: true,
    hidden: false,
  },
  {
    id: "sample-text",
    position: { x: 532, y: 40 },
    size: "third",
    title: "Sample text",
    description: "",
    citation: SAMPLE_CITATION,
    content: {
      kind: "text",
      body: "Select a widget to edit its title, description, citation and size.",
    },
    isSample: true,
    hidden: false,
  },
];
