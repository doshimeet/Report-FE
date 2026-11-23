// Widget types are registry entries (R-29). The shell, palette, canvas and properties panel only
// read this list. A new type is added by adding one entry here and nothing else.

import type { ComponentType } from "react";
import {
  ChartColumn,
  ChartLine,
  ChartPie,
  ChartScatter,
  Hash,
  Table,
  Type,
  type LucideIcon,
} from "lucide-react";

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
import { API_TYPES } from "@/atlas/live/backend";
import { LiveWidgetBody, LiveWidgetEditor } from "@/atlas/live/LiveWidget";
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
  /** The description and the citation come from the API, so the forms do not offer them. */
  apiText?: boolean;
}

const API_ICONS = { narrative: Type, kpi: Hash, chart: ChartLine, table: Table };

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
  // The types of the API. One is added through the API and comes back filled, so create is only
  // the empty shape.
  ...API_TYPES.map(
    (kind): WidgetDefinition => ({
      kind,
      label: messages.kinds[kind].label,
      icon: API_ICONS[kind],
      create: () => ({
        title: messages.kinds[kind].defaultTitle,
        description: "",
        citation: "",
        content: {
          kind,
          api: {
            id: "",
            type: kind,
            title: "",
            state: "planned",
            width: "half",
            row_version: 0,
            source_line: null,
            verified: null,
            failure: null,
            plan: null,
            content: null,
            insight: null,
          },
        },
        isSample: false,
        hidden: false,
      }),
      Body: LiveWidgetBody,
      Editor: LiveWidgetEditor,
      apiText: true,
    })
  ),
];

export function getWidgetDefinition(kind: WidgetKind): WidgetDefinition {
  const definition = widgetRegistry.find((d) => d.kind === kind);
  if (!definition) throw new Error(`Unknown widget kind: ${kind}`);
  return definition;
}
