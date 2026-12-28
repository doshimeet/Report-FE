// Pure TypeScript: no React, no strings (R-28, R-23).
//
// What a widget is made of (owner request 2026-12-20): a widget is one or more elements, top to bottom,
// under one title, one indicator and one source. The person builds it in the guided report or on the
// canvas, and the API makes it as one widget.

import { MAX_WIDGET_HEIGHT, WIDGET_HEIGHT, startHeight, type WidgetSize } from "./widget";

/** The elements there are, in the order they are offered. */
export const ELEMENT_KINDS = [
  "text",
  "stat",
  "stats",
  "bar",
  "line",
  "area",
  "scatter",
  "pie",
  "datatable",
  "map",
  "image",
] as const;
export type ElementKind = (typeof ELEMENT_KINDS)[number];

/** What one text of several in a widget is about: what stands out, how it moved, or how the economies differ. */
export type TextTopic = "findings" | "trend" | "comparison";

/** One element of a widget, and what it shows. A widget can mix indicators (owner request 2026-12-20). */
export interface WidgetPart {
  type: ElementKind;
  /** The name of one of the request's indicators. Null: the first one, and always for a picture. */
  indicator: string | null;
  /** A text only. Left out, it says what the data show. */
  topic?: TextTopic;
}

export interface WidgetStructure {
  id: string;
  /** Empty: the API names it after its indicators. */
  title: string;
  elements: WidgetPart[];
  /** Its own width and height, in canvas units (owner request 2026-12-22). Left out: those of all the widgets. */
  size?: WidgetSize;
  height?: number;
}

export const kindsOf = ({ elements }: Pick<WidgetStructure, "elements">): ElementKind[] => elements.map(({ type: kind }) => kind);

/** The indicators a widget shows, each once, in the order of its elements. */
export const indicatorsOf = ({ elements }: Pick<WidgetStructure, "elements">): string[] => [
  ...new Set(elements.flatMap(({ indicator }) => indicator ?? [])),
];

/** The API's own limits. */
export const MAX_ELEMENTS = 6;
export const MAX_STRUCTURES = 20;

/** What is wrong with a structure, or null. Pictures alone have no data to share, so they stay one to a widget. */
export function structureProblem(elements: readonly ElementKind[]): "empty" | "onlyImages" | null {
  if (elements.length === 0) return "empty";
  return elements.length > 1 && elements.every((kind) => kind === "image") ? "onlyImages" : null;
}

// The room each element asks for, in canvas units, so a widget placed on its own opens without scrolling.
const ROOM: Record<ElementKind, number> = {
  text: 130,
  stat: 110,
  stats: 150,
  bar: 230,
  line: 230,
  area: 230,
  scatter: 230,
  pie: 230,
  datatable: 220,
  map: 320,
  image: 200,
};

/** The room an element asks for, in canvas units. */
export const elementRoom = (kind: ElementKind) => ROOM[kind];

/** The height a widget needs for its elements, within the limits of a widget. One element is drawn alone,
 *  with no card, at its own height. */
export function structureHeight(elements: readonly ElementKind[]): number {
  // The API takes no layout under 100.
  if (elements.length === 1) return Math.max(100, startHeight(elements[0]));
  const wanted = 130 + elements.reduce((sum, kind) => sum + ROOM[kind], 0);
  return Math.min(MAX_WIDGET_HEIGHT, Math.max(WIDGET_HEIGHT, wanted));
}
