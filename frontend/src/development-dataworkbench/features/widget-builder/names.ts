import type { SuggestionPurpose } from "@/development-dataworkbench/domain/widget-suggestions";
import type { ElementKind, WidgetPart } from "@/development-dataworkbench/domain/widget-structure";
import { messages } from "@/development-dataworkbench/platform/messages";

/** The elements in words: "Key figure, Line chart, Text". */
export const elementNames = (elements: readonly ElementKind[]) => elements.map((kind) => messages.kinds[kind].label).join(", ");

/** One element in words. A text among several says what it is about: "Text on the trend". */
export const partName = ({ type: kind, topic }: Pick<WidgetPart, "type" | "topic">) =>
  kind === "text" && topic ? messages.widgetBuilder.topics[topic] : messages.kinds[kind].label;

/** The elements of a widget in words. A name that comes back is counted: "Text on the findings × 3". */
export function partNames(parts: readonly WidgetPart[]): string {
  const counts = new Map<string, number>();
  for (const part of parts) counts.set(partName(part), (counts.get(partName(part)) ?? 0) + 1);
  return [...counts].map(([name, count]) => (count > 1 ? `${name} × ${count}` : name)).join(", ");
}

/** A widget by its title, or by what it holds when it has none. */
export const structureName = ({ title, elements }: { title: string; elements: readonly ElementKind[] }) =>
  title.trim() || elementNames(elements);

/** The name of an indicator without what is in brackets. */
const shortName = (indicator: string) => indicator.replace(/\s*\([^)]*\)\s*$/, "") || indicator;

/** What a suggested widget is called: the subject first, then what the widget is for. */
export function suggestionTitle(purpose: SuggestionPurpose, indicators: readonly string[]): string {
  const names = indicators.map(shortName);
  const subject = names.length < 3 ? names.join(" and ") : messages.widgetBuilder.suggested.several(names[0], names.length - 1);
  return messages.widgetBuilder.suggested.titles[purpose](subject);
}
