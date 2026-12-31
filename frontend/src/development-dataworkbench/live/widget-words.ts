import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import type { ElementContent, Piece } from "@/development-dataworkbench/services/types";

import { textOf } from "./text";

const wordsOfElement = (content: ElementContent | null): string[] =>
  content && "blocks" in content ? content.blocks.map((block) => textOf(block.children)) : [];

/** Everything a widget says in words, for the search: its texts, its insight and its description. */
export function widgetWords({ content, description }: WidgetModel): string {
  const words = [description];
  if ("api" in content) {
    const { content: shown, insight, plan } = content.api;
    if (shown) words.push(...("elements" in shown ? shown.elements.flatMap((one) => wordsOfElement(one.content)) : wordsOfElement(shown)));
    if (insight) words.push(textOf(insight.children as Piece[]));
    if (plan?.indicator.name) words.push(plan.indicator.name);
  } else if (content.type === "text") words.push(content.body);
  return words.filter(Boolean).join(" ");
}
