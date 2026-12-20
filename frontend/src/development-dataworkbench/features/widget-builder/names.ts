import type { ElementKind } from "@/development-dataworkbench/domain/widget-structure";
import { messages } from "@/development-dataworkbench/platform/messages";

/** The elements in words: "Key figure, Line chart, Text". */
export const elementNames = (elements: readonly ElementKind[]) => elements.map((kind) => messages.kinds[kind].label).join(", ");

/** A widget by its title, or by what it holds when it has none. */
export const structureName = ({ title, elements }: { title: string; elements: readonly ElementKind[] }) =>
  title.trim() || elementNames(elements);
