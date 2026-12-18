// RAWGraphs ships no type declarations. These cover the part of its API the app calls.

declare module "@rawgraphs/rawgraphs-core" {
  export type DataType = "number" | "string" | "date";
  /** Each dimension of a chart takes one column, or several for a multiple dimension. */
  export type Mapping = Record<string, { value: string | string[]; config?: Record<string, unknown> }>;
  export interface ChartImplementation {
    metadata: { id: string; name: string; categories: string[]; description: string };
    dimensions: { id: string; name: string; validTypes: DataType[]; required: boolean; multiple?: boolean }[];
    visualOptions: Record<string, unknown>;
  }
  export interface RawChart {
    renderToDOM(node: Element): unknown;
    renderToString(document?: Document): string;
  }
  export function chart(
    implementation: ChartImplementation,
    config: {
      data: Record<string, unknown>[];
      mapping: Mapping;
      dataTypes: Record<string, DataType>;
      visualOptions?: Record<string, unknown>;
      styles?: Record<string, unknown>;
    }
  ): RawChart;
  export function getAggregatorNames(): string[];
}

declare module "@rawgraphs/rawgraphs-charts" {
  import type { ChartImplementation } from "@rawgraphs/rawgraphs-core";
  export const boxplot: ChartImplementation;
  export const violinplot: ChartImplementation;
  export const beeswarm: ChartImplementation;
  export const hexagonalBinning: ChartImplementation;
  export const contourPlot: ChartImplementation;
}
