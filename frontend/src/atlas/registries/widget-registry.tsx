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
  Map as MapIcon,
  Table,
  Type,
  type LucideIcon,
  LayoutDashboard,
  Image, Video, Music, Shapes, Star, Minus, MoveUpRight, PanelsTopLeft, ListOrdered,
  UnfoldVertical, ListEnd, BookOpen, SlidersHorizontal, Link, PanelsRightBottom,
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
} from "@/atlas/domain/sample-data";
import type {
  CategoryDatum,
  CategoryKind,
  WidgetDraft,
  WidgetKind,
  WidgetModel,
  WidgetPatch,
  WidgetSize,
} from "@/atlas/domain/widget";
import { BarWidgetBody } from "@/atlas/features/widgets/bar-widget";
import { LineWidgetBody } from "@/atlas/features/widgets/line-widget";
import { MapWidgetBody } from "@/atlas/features/widgets/map-widget";
import { RichTextEditor, RichTextWidgetBody, starterBlocks } from "@/atlas/features/widgets/richtext-widget";
import { PieWidgetBody } from "@/atlas/features/widgets/pie-widget";
import { StatWidgetBody } from "@/atlas/features/widgets/stat-widget";
import { StatsWidgetBody } from "@/atlas/features/widgets/stats-widget";
import { TableWidgetBody } from "@/atlas/features/widgets/table-widget";
import { ScatterWidgetBody } from "@/atlas/features/widgets/scatter-widget";
import {
  TextWidgetBody,
  TextWidgetEditor,
} from "@/atlas/features/widgets/text-widget";
import { CategoryDataEditor, ScatterDataEditor } from "@/atlas/features/widgets/data-editor";
import { API_TYPES } from "@/atlas/live/backend";
import { LiveWidgetBody, LiveWidgetEditor } from "@/atlas/live/LiveWidget";
import { messages } from "@/atlas/platform/messages";
import { STUDIO_KINDS } from "@/atlas/domain/studio-widget";
import { StudioWidgetBody, StudioWidgetEditor } from "@/atlas/features/widgets/studio-widget";

export interface WidgetBodyProps {
  widget: WidgetModel;
  /** Edit mode: the body may make its own text editable in place. */
  editing?: boolean;
  /** Applies a typed change (when a field loses focus). */
  onChange?: (patch: WidgetPatch) => void;
  /** Escape in a field: leave edit mode. */
  onDone?: () => void;
  /** A Rich text widget's section (block) picked for the format bar, and how one is picked. */
  selectedBlockId?: string | null;
  onSelectBlock?: (blockId: string) => void;
}

export interface WidgetDefinition {
  kind: WidgetKind;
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
}

const API_ICONS = { narrative: Type, kpi: Hash, chart: ChartLine, table: Table };
const STUDIO_ICONS = {
  image: Image, video: Video, audio: Music, value: Hash, "manual-table": Table, "manual-chart": ChartColumn,
  shape: Shapes, icon: Star, "line-rule": Minus, connector: MoveUpRight, container: PanelsTopLeft,
  "page-break": UnfoldVertical, contents: ListOrdered, footnote: ListEnd, sources: BookOpen,
  filter: SlidersHorizontal, link: Link, "view-switcher": PanelsRightBottom,
};

// A sample-data kind whose content is label and value rows (R-37: the data is labelled sample).
function categoryEntry(
  kind: Exclude<CategoryKind, "bar" | "pie">,
  icon: LucideIcon,
  Body: WidgetDefinition["Body"],
  data: CategoryDatum[]
): WidgetDefinition {
  return {
    kind,
    label: messages.kinds[kind].label,
    icon,
    create: () => ({
      title: messages.kinds[kind].defaultTitle,
      description: "",
      citation: SAMPLE_CITATION,
      content: { kind, data: data.map((d) => ({ ...d })) },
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
    // Text in sections, each with its own type and formatting (domain/rich-text.ts).
    kind: "richtext",
    label: messages.kinds.richtext.label,
    icon: FileText,
    create: () => ({
      title: messages.kinds.richtext.defaultTitle,
      description: "",
      citation: "",
      content: { kind: "richtext", blocks: starterBlocks() },
      isSample: false,
      hidden: false,
    }),
    Body: RichTextWidgetBody,
    Editor: RichTextEditor,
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
  categoryEntry("line", ChartLine, LineWidgetBody, sampleSeriesData),
  categoryEntry("area", ChartArea, LineWidgetBody, sampleSeriesData),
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
  categoryEntry("stat", Hash, StatWidgetBody, sampleStatData),
  categoryEntry("stats", LayoutDashboard, StatsWidgetBody, sampleStatsData),
  categoryEntry("datatable", Table, TableWidgetBody, sampleBarData),
  mapEntry(),
  ...STUDIO_KINDS.map((kind): WidgetDefinition => ({
    kind,
    label: messages.kinds[kind].label,
    icon: STUDIO_ICONS[kind],
    defaultSize: ["container", "view-switcher", "page-break"].includes(kind) ? "full" : "half",
    create: () => ({ title: messages.kinds[kind].defaultTitle, description: "", citation: "",
      content: { kind, api: { id: "", type: "studio", title: "", state: "draft", width: "half", row_version: 0,
        source_line: null, verified: null, failure: null, plan: null, content: { kind }, insight: null } },
      isSample: false, hidden: false }),
    Body: StudioWidgetBody,
    Editor: StudioWidgetEditor,
    apiText: true,
  })),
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
