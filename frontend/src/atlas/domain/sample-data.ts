// SAMPLE DATA ONLY (R-37). These numbers are invented for the scaffold. They are not production
// data and do not come from any source.

import type { CategoryDatum, ScatterDatum, WidgetModel } from "./widget";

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
