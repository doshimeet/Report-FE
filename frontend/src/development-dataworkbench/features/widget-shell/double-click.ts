import type { MouseEvent } from "react";

/** What a double click on a widget landed on. */
export interface Pressed {
  /** The element of the widget, by its place. Null outside its elements, as on the title. */
  at: number | null;
  /** The part of the element that has a field of its own in Properties, such as the title of an axis. */
  part: string | null;
  /** The element is a text, which is typed in place. */
  text: boolean;
}

// The labels along an axis stand for its title too, so a chart with no titles yet leads to the field for one.
const AXES = [
  [".recharts-xAxis-tick-labels", "x_title"],
  [".recharts-yAxis-tick-labels", "y_title"],
] as const;

/** The second click of a double click. Not the browser's own double-click event: a chart is drawn again on the first
 *  click, and a line or a bar that is no longer there gets none. */
export const isSecondClick = (event: MouseEvent) => event.detail === 2;

/** Null on a button, a link or a field, which have a use of their own. */
export function pressedAt(event: MouseEvent): Pressed | null {
  const { target } = event;
  if (!(target instanceof Element) || target.closest("button, a, input, select, textarea, [role=radiogroup]")) return null;
  const element = target.closest<HTMLElement>("[data-at]");
  const axis = AXES.find(([css]) => target.closest(css));
  return {
    at: element ? Number(element.dataset.at) : null,
    part: target.closest<HTMLElement>("[data-part]")?.dataset.part ?? axis?.[1] ?? null,
    text: element?.dataset.element === "narrative",
  };
}
