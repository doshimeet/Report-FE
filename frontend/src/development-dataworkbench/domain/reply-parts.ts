// A chat response with data is read as in other AI assistants (owner request 2026-12-24): an overview of what was
// made, the widgets, what the data show, a closing paragraph, and what to ask next. The API sends one text: a
// sentence that says what the data are, any notes about them, then in paragraphs of their own what the values show.

import { messages } from "@/development-dataworkbench/platform/messages";
import type { RequestFields } from "./request";
import type { ChartContent, CombinedContent } from "@/development-dataworkbench/services";
import { elementWidget, unitOf, valueGroups } from "./statistics";
import type { WidgetModel } from "./widget";

const m = messages.chatPage.answer;

const OPENS = "Here is the data you asked for:";
const OPENING = /^Here is the data you asked for: (.+) in (.+?), ([^,]+) to ([^,]+), shown in (?:\d+ widgets|a widget with .+?)\.(?= |$)/;

const LIST = new Intl.ListFormat("en-GB", { type: "conjunction" });

/** The names in a list such as "Canada and Mexico and Spain". The request holds the same names with commas between
 *  them, so an "and" that is part of a name (Trinidad and Tobago) stands in both and stays. */
function economyNames(listed: string, commas: string): string[] {
  const names = [""];
  let [a, b] = [0, 0];
  while (a < listed.length && b < commas.length) {
    if (listed[a] === commas[b]) {
      names[names.length - 1] += listed[a];
      [a, b] = [a + 1, b + 1];
    } else if (listed.startsWith(" and ", a) && commas.startsWith(", ", b)) {
      names.push("");
      [a, b] = [a + 5, b + 2];
    } else return [listed];
  }
  return a === listed.length && b === commas.length ? names : [listed];
}

/** The API's opening sentence in the words of the app. Null while the sentence is still on its way. */
function introduction(text: string, fields: RequestFields | undefined): string | null {
  const plain = text.replaceAll("**", "");
  const found = OPENING.exec(plain);
  if (!found) return null;
  const [sentence, indicators, economies, from, to] = found;
  return m.intro(
    fields?.indicators ? LIST.format(fields.indicators.split("; ")) : indicators,
    LIST.format(economyNames(economies, fields?.economies ?? "")),
    from,
    to
  ) + plain.slice(sentence.length);
}

type Element = keyof typeof m.elements;

/** What a widget holds, such as a line chart and a table. */
function elementsOf({ content }: WidgetModel): Element[] {
  if (!("api" in content) || !content.api.content) return [];
  const { api } = content;
  const parts = api.type === "combined" ? (api.content as CombinedContent).elements : [{ type: api.type, content: api.content }];
  return [
    ...new Set(
      parts.map((one) => (one.type === "chart" ? ((one.content as ChartContent).chart_type as Element) : (one.type as Element)))
    ),
  ].filter((one) => one in m.elements);
}

/** More widgets than this are counted, not named. */
const MOST_NAMED = 4;

/** What was made: each widget by its title, with what is in it unless the title says so. */
function contents(widgets: readonly WidgetModel[]): string {
  if (widgets.length > MOST_NAMED) return m.manyWidgets(widgets.length);
  const named = widgets.map((widget) => {
    const title = widget.title || messages.widget.untitled;
    const parts = elementsOf(widget).map((one) => m.elements[one]).filter((name) => !title.toLowerCase().includes(name));
    return m.holds(title, LIST.format(parts));
  });
  return m.contains(named, LIST.format(named));
}

/** Requests that fit what the response shows, for one whose text proposes none. */
export function nextFor(widgets: readonly WidgetModel[], fields: RequestFields | undefined): string[] {
  const shown = new Set(widgets.flatMap(elementsOf));
  if (shown.size === 0) return m.prompts;
  const years = /^(\d{4}) to (\d{4})$/.exec(fields?.period ?? "");
  return [
    ...(shown.has("line") ? [] : [m.next.line]),
    ...(shown.has("map") ? [] : [m.next.map]),
    ...(shown.has("table") ? [] : [m.next.table]),
    ...(years ? [m.next.longer(Number(years[1]) - 5, Number(years[2]))] : []),
  ];
}

/** Where the latest value is highest and lowest, for a response whose text does not say what the values show. */
function comparison(widgets: readonly WidgetModel[]): string {
  const charts = widgets.flatMap((widget) =>
    "api" in widget.content && widget.content.api.type === "combined"
      ? ((widget.content.api.content as CombinedContent | null)?.elements ?? []).map((_, at) => elementWidget(widget, at))
      : [widget]
  );
  for (const { title, content } of charts) {
    const groups = valueGroups(content).filter((group) => group.name);
    const period = groups[0]?.values.at(-1)?.label;
    if (groups.length < 2 || !period || !groups.every((group) => group.values.at(-1)?.label === period)) continue;
    const ranked = groups.map((group) => ({ name: group.name, value: group.values.at(-1)!.value })).sort((a, b) => b.value - a.value);
    const [high, low] = [ranked[0], ranked[ranked.length - 1]];
    if (high.value === low.value) continue;
    const show = (value: number) => value.toLocaleString("en-US", { maximumFractionDigits: 2 });
    return m.compared(title.replace(/:[^:]*$/, ""), unitOf(content), period, [high.name, show(high.value)], [low.name, show(low.value)]);
  }
  return "";
}

export interface ReplyParts {
  /** Above the widgets. A response without widgets is all of it. */
  intro: string;
  /** Under them: what the data show. */
  explanation: string;
  closing: string;
}

/** The text of a response, in the parts it is read in. `closing` is the API's own last paragraph, when it wrote one. */
export function replyParts(
  text: string,
  widgets: readonly WidgetModel[] | undefined,
  fields: RequestFields | undefined,
  done: boolean,
  closing?: string
): ReplyParts {
  // Not the API's answer with data: its text stays as it is.
  if (!text.startsWith(OPENS)) return { intro: text, explanation: done && widgets?.length ? comparison(widgets) : "", closing: "" };
  const [first, ...rest] = text.split(/\n{2,}/);
  const intro = introduction(first, fields);
  if (!done || !widgets?.length) return { intro: intro ?? (done ? first : ""), explanation: "", closing: "" };
  const told = rest.join("\n\n").trim();
  const own = closing && told.endsWith(closing) ? closing : "";
  // A widget with a text of its own says it already.
  const written = widgets.some((widget) => elementsOf(widget).includes("narrative"));
  return {
    intro: `${intro ?? first}\n${contents(widgets)}`,
    explanation: (own ? told.slice(0, -own.length).trim() : told) || (written ? "" : comparison(widgets)),
    closing: own || m.close((fields?.economies ?? "").includes(", ")),
  };
}
