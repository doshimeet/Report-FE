import type { CategoryDatum, NamedSeries } from "@/development-dataworkbench/domain/widget";

/** The rows of a chart's data table (R-06): label and value, or with several series a value of each. */
export function tableRows(data: CategoryDatum[], series: NamedSeries[] | null): (string | number)[][] {
  if (!series) return data.map((d) => [d.label, d.value]);
  const labels = [...new Set(series.flatMap((one) => one.data.map((d) => d.label)))];
  return labels.map((label) => [label, ...series.map((one) => one.data.find((d) => d.label === label)?.value ?? "")]);
}
