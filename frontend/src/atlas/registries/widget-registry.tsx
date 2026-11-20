// Widget types are registry entries (R-29). The shell, palette, canvas and properties panel only
// read this list. A new type is added by adding one entry here and nothing else.

import type { ComponentType } from "react";
import { ChartColumn, ChartPie, ChartScatter, Type, type LucideIcon } from "lucide-react";

import {
  SAMPLE_CITATION,
  sampleBarData,
  samplePieData,
  sampleScatterData,
} from "@/atlas/domain/sample-data";
import type {
  WidgetDraft,
  WidgetKind,
  WidgetModel,
  WidgetPatch,
} from "@/atlas/domain/widget";
import { BarWidgetBody } from "@/atlas/features/widgets/bar-widget";
import { PieWidgetBody } from "@/atlas/features/widgets/pie-widget";
import { ScatterWidgetBody } from "@/atlas/features/widgets/scatter-widget";
import {
  TextWidgetBody,
  TextWidgetEditor,
} from "@/atlas/features/widgets/text-widget";
import { CategoryDataEditor, ScatterDataEditor } from "@/atlas/features/widgets/data-editor";
import { messages } from "@/atlas/platform/messages";

export interface WidgetDefinition {
  kind: WidgetKind;
  label: string;
  icon: LucideIcon;
  /** Defaults for a newly added widget. */
  create: () => WidgetDraft;
  Body: ComponentType<{ widget: WidgetModel }>;
  /** Type-specific properties, shown below the common ones. */
  Editor?: ComponentType<{
    widget: WidgetModel;
    onChange: (patch: WidgetPatch) => void;
  }>;
}

export const widgetRegistry: readonly WidgetDefinition[] = [
  {
    kind: "text",
    label: messages.kinds.text.label,
    icon: Type,
    create: () => ({
      title: messages.kinds.text.defaultTitle,
      description: "",
      citation: "",
      content: { kind: "text", body: "" },
      isSample: false,
      hidden: false,
    }),
    Body: TextWidgetBody,
    Editor: TextWidgetEditor,
  },
  {
    kind: "bar",
    label: messages.kinds.bar.label,
    icon: ChartColumn,
    create: () => ({
      title: messages.kinds.bar.defaultTitle,
      description: "",
      citation: SAMPLE_CITATION,
      content: { kind: "bar", data: sampleBarData.map((d) => ({ ...d })) },
      isSample: true,
      hidden: false,
    }),
    Body: BarWidgetBody,
    Editor: CategoryDataEditor,
  },
  {
    kind: "scatter",
    label: messages.kinds.scatter.label,
    icon: ChartScatter,
    create: () => ({
      title: messages.kinds.scatter.defaultTitle,
      description: "",
      citation: SAMPLE_CITATION,
      content: {
        kind: "scatter",
        data: sampleScatterData.map((d) => ({ ...d })),
      },
      isSample: true,
      hidden: false,
    }),
    Body: ScatterWidgetBody,
    Editor: ScatterDataEditor,
  },
  {
    kind: "pie",
    label: messages.kinds.pie.label,
    icon: ChartPie,
    create: () => ({
      title: messages.kinds.pie.defaultTitle,
      description: "",
      citation: SAMPLE_CITATION,
      content: { kind: "pie", data: samplePieData.map((d) => ({ ...d })) },
      isSample: true,
      hidden: false,
    }),
    Body: PieWidgetBody,
    Editor: CategoryDataEditor,
  },
];

export function getWidgetDefinition(kind: WidgetKind): WidgetDefinition {
  const definition = widgetRegistry.find((d) => d.kind === kind);
  if (!definition) throw new Error(`Unknown widget kind: ${kind}`);
  return definition;
}
