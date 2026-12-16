import { ArrowUpRight, Circle, Diamond, Minus, RectangleHorizontal, Triangle } from "lucide-react";

import type { StudioContent } from "@/atlas/domain/studio-widget";
import type { ApiWidget } from "@/atlas/services/types";

export const graphics = {
  rectangle: { title: "Rectangle", Icon: RectangleHorizontal, width: 180, height: 100 },
  circle: { title: "Circle", Icon: Circle, width: 120, height: 120 },
  triangle: { title: "Triangle", Icon: Triangle, width: 140, height: 112 },
  diamond: { title: "Diamond", Icon: Diamond, width: 148, height: 112 },
  line: { title: "Line", Icon: Minus, width: 280, height: 32 },
  arrow: { title: "Arrow", Icon: ArrowUpRight, width: 190, height: 90 },
} as const;

export type GraphicInsert = keyof typeof graphics;

export function isGraphicInsert(kind: string): kind is GraphicInsert {
  return Object.hasOwn(graphics, kind);
}

export function graphicContent(kind: GraphicInsert): StudioContent {
  if (kind === "line" || kind === "arrow") {
    return { kind: kind === "line" ? "line-rule" : "connector", color: "#004370", stroke: 2 };
  }
  return { kind: "shape", variant: kind, color: "#004370", background: "#eaf4fa", stroke: 2 };
}

export function widgetGraphic(widget?: ApiWidget): StudioContent | undefined {
  const content = widget?.type === "studio" ? widget.content as StudioContent | null : null;
  if (content && (content.kind === "shape" || content.kind === "line-rule" || content.kind === "connector")) return content;
}
