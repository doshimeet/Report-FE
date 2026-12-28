// Widget types are registry entries (R-29). The shell, palette, canvas and properties panel only
// read this list. A new type is added by adding one entry here and nothing else.

import type { ComponentType } from "react";
import {
  ChartArea,
  ChartColumn,
  ChartLine,
  ChartPie,
  ChartScatter,
  FileText,
  Hash,
  Image as ImageIcon,
  Map as MapIcon,
  Table,
  Type,
  type LucideIcon,
  LayoutDashboard,
} from "lucide-react";

import {
  SAMPLE_CITATION,
  sampleBarData,
  samplePieData,
  sampleScatterData,
  sampleSeriesData,
  sampleMapData,
  sampleStatData,
  sampleStatsData,
} from "@/development-dataworkbench/demo/sample-data";
import {
  apiTypeOf,
  type CategoryDatum,
  type CategoryKind,
  type LiveKind,
  type WidgetDraft,
  type WidgetKind,
  type WidgetModel,
  type WidgetPatch,
  type WidgetSize,
} from "@/development-dataworkbench/domain/widget";
import { BarWidgetBody } from "@/development-dataworkbench/features/widgets/bar-widget";
import { ImageWidgetBody, ImageWidgetEditor } from "@/development-dataworkbench/features/widgets/image-widget";
import { LineWidgetBody } from "@/development-dataworkbench/features/widgets/line-widget";
import { MapWidgetBody } from "@/development-dataworkbench/features/widgets/map-widget";
import { RichTextEditor, RichTextWidgetBody, starterBlocks } from "@/development-dataworkbench/features/widgets/richtext-widget";
import { PieWidgetBody } from "@/development-dataworkbench/features/widgets/pie-widget";
import { StatWidgetBody } from "@/development-dataworkbench/features/widgets/stat-widget";
import { StatsWidgetBody } from "@/development-dataworkbench/features/widgets/stats-widget";
import { TableWidgetBody } from "@/development-dataworkbench/features/widgets/table-widget";
import { ScatterWidgetBody } from "@/development-dataworkbench/features/widgets/scatter-widget";
import {
  TextWidgetBody,
  TextWidgetEditor,
} from "@/development-dataworkbench/features/widgets/text-widget";
import { CategoryDataEditor, ScatterDataEditor } from "@/development-dataworkbench/features/widgets/data-editor";
import { API_TYPES } from "@/development-dataworkbench/live/backend";
import { LiveWidgetBody, LiveWidgetEditor } from "@/development-dataworkbench/live/LiveWidget";
import { messages } from "@/development-dataworkbench/platform/messages";

export interface WidgetBodyProps {
  widget: WidgetModel;
  /** Edit mode: the body may make its own text editable in place. */
  editing?: boolean;
  /** Drawn alone on the page, with no card: its controls are in its menu, and a text has no box to fill. */
  bare?: boolean;
  /** Applies a typed change (when a field loses focus). */
  onChange?: (patch: WidgetPatch) => void;
  /** Escape in a field: leave edit mode. */
  onDone?: () => void;
  /** A Rich text widget's section (block) picked for the format bar, and how one is picked. */
  selectedBlockId?: string | null;
  onSelectBlock?: (blockId: string) => void;
}

export interface WidgetDefinition {
  type: WidgetKind;
  label: string;
  icon: LucideIcon;
  /** Defaults for a newly added widget. */
  create: () => WidgetDraft;
  /** The width a new widget takes when no page layout decides it. Half when absent. */
  defaultSize?: WidgetSize;
  /** The widget's content. With `editing`, a text widget's own text is typed into in place
   *  (owner request 2026-12-11); every other body ignores it. */
  Body: ComponentType<WidgetBodyProps>;
  /** Type-specific properties, shown below the common ones. */
  Editor?: ComponentType<{
    widget: WidgetModel;
    onChange: (patch: WidgetPatch) => void;
  }>;
  /** The description and the citation come from the API, so the forms do not offer them. */
  apiText?: boolean;
  /** The content is the person's own (an uploaded image), so a new widget is ready at once and
   *  never a proposal waiting for Generate (owner request 2026-12-13). */
  ownContent?: boolean;
}

const API_ICONS: Record<LiveKind, LucideIcon> = {
  narrative: Type,
  kpi: Hash,
  chart: ChartLine,
  table: Table,
  "live-map": MapIcon,
  "live-image": ImageIcon,
  "live-combined": LayoutDashboard,
};

// A sample-data kind whose content is label and value rows (R-37: the data is labelled sample).
function categoryEntry(
  kind: Exclude<CategoryKind, "bar" | "pie">,
  icon: LucideIcon,
  Body: WidgetDefinition["Body"],
  data: CategoryDatum[]
): WidgetDefinition {
  return {
    type: kind,
    label: messages.kinds[kind].label,
    icon,
    create: () => ({
      title: messages.kinds[kind].defaultTitle,
      description: "",
      citation: SAMPLE_CITATION,
      content: { type: kind, data: data.map((d) => ({ ...d })) },
      isSample: true,
      hidden: false,
    }),
    Body,
    Editor: CategoryDataEditor,
  };
}

// The country map needs room to be readable: a new one is a full row and taller than the default
// (PROPOSED, R-35: 560 canvas units, within MAX_WIDGET_HEIGHT).
function mapEntry(): WidgetDefinition {
  const base = categoryEntry("map", MapIcon, MapWidgetBody, sampleMapData);
  return { ...base, defaultSize: "full", create: () => ({ ...base.create(), height: 560 }) };
}

export const widgetRegistry: readonly WidgetDefinition[] = [
  {
    type: "text",
    label: messages.kinds.text.label,
    icon: Type,
    create: () => ({
      title: messages.kinds.text.defaultTitle,
      description: "",
      citation: "",
      content: { type: "text", body: "" },
      isSample: false,
      hidden: false,
    }),
    Body: TextWidgetBody,
    Editor: TextWidgetEditor,
  },
  {
    // Text in sections, each with its own type and formatting (domain/rich-text.ts).
    type: "richtext",
    label: messages.kinds.richtext.label,
    icon: FileText,
    create: () => ({
      title: messages.kinds.richtext.defaultTitle,
      description: "",
      citation: "",
      content: { type: "richtext", blocks: starterBlocks() },
      isSample: false,
      hidden: false,
    }),
    Body: RichTextWidgetBody,
    Editor: RichTextEditor,
  },
  {
    // A picture the person uploads (owner request 2026-12-13). Not sample data: it is theirs.
    type: "image",
    label: messages.kinds.image.label,
    icon: ImageIcon,
    create: () => ({
      title: messages.kinds.image.defaultTitle,
      description: "",
      citation: "",
      content: { type: "image", src: "", alt: "", fit: "contain" },
      isSample: false,
      hidden: false,
    }),
    Body: ImageWidgetBody,
    Editor: ImageWidgetEditor,
    ownContent: true,
  },
  {
    type: "bar",
    label: messages.kinds.bar.label,
    icon: ChartColumn,
    create: () => ({
      title: messages.kinds.bar.defaultTitle,
      description: "",
      citation: SAMPLE_CITATION,
      content: { type: "bar", data: sampleBarData.map((d) => ({ ...d })) },
      isSample: true,
      hidden: false,
    }),
    Body: BarWidgetBody,
    Editor: CategoryDataEditor,
  },
  categoryEntry("line", ChartLine, LineWidgetBody, sampleSeriesData),
  categoryEntry("area", ChartArea, LineWidgetBody, sampleSeriesData),
  {
    type: "scatter",
    label: messages.kinds.scatter.label,
    icon: ChartScatter,
    create: () => ({
      title: messages.kinds.scatter.defaultTitle,
      description: "",
      citation: SAMPLE_CITATION,
      content: {
        type: "scatter",
        data: sampleScatterData.map((d) => ({ ...d })),
      },
      isSample: true,
      hidden: false,
    }),
    Body: ScatterWidgetBody,
    Editor: ScatterDataEditor,
  },
  {
    type: "pie",
    label: messages.kinds.pie.label,
    icon: ChartPie,
    create: () => ({
      title: messages.kinds.pie.defaultTitle,
      description: "",
      citation: SAMPLE_CITATION,
      content: { type: "pie", data: samplePieData.map((d) => ({ ...d })) },
      isSample: true,
      hidden: false,
    }),
    Body: PieWidgetBody,
    Editor: CategoryDataEditor,
  },
  categoryEntry("stat", Hash, StatWidgetBody, sampleStatData),
  categoryEntry("stats", LayoutDashboard, StatsWidgetBody, sampleStatsData),
  categoryEntry("datatable", Table, TableWidgetBody, sampleBarData),
  mapEntry(),
  // The types of the API. One is added through the API and comes back filled, so create is only
  // the empty shape.
  ...API_TYPES.map(
    (kind): WidgetDefinition => ({
      type: kind,
      label: messages.kinds[kind].label,
      icon: API_ICONS[kind],
      create: () => ({
        title: messages.kinds[kind].defaultTitle,
        description: "",
        citation: "",
        content: {
          type: kind,
          api: {
            id: "",
            type: apiTypeOf(kind),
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
  const definition = widgetRegistry.find((d) => d.type === kind);
  if (!definition) throw new Error(`Unknown widget kind: ${kind}`);
  return definition;
}
