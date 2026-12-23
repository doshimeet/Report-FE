// The text of a widget as the API stores it, as it is typed, and in the format chosen for it.

import { listKindOf, markOf, withoutMark, type ListKind } from "@/development-dataworkbench/domain/list-lines";
import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import { resolvedSectionStyle, type ResolvedSectionStyle, type SectionStyle } from "@/development-dataworkbench/domain/widget-sections";
import type { Mark, Piece, TextContent } from "@/development-dataworkbench/services";

import { isMark, piecesOf, textOf } from "./text";

type Block = TextContent["blocks"][number];
const listOf = (block: Block): ListKind | null => (block.type === "bullet" || block.type === "number" ? block.type : null);

/** The words as they are typed: a blank line between paragraphs, and each line of a list with its mark. */
export function wordsOf({ blocks }: TextContent): string {
  let at = 0;
  return blocks
    .map((block, index) => {
      const kind = listOf(block);
      const before = index > 0 ? listOf(blocks[index - 1]) : null;
      at = kind === "number" && before === "number" ? at + 1 : 1;
      const gap = index === 0 ? "" : kind && before ? "\n" : "\n\n";
      return gap + (kind ? markOf(kind, at) : "") + textOf(block.children);
    })
    .join("");
}

/** Typed words as the API stores them: a blank line starts a paragraph, a line with a mark is a line of a list,
 *  and a number keeps its claim. `marksFor` has the numbers a block may name. */
export function blocksOf(words: string, before: TextContent, marksFor: (index: number, text: string) => Mark[]): TextContent {
  const parts: { type: Block["type"] | null; text: string }[] = [];
  let open: string[] = [];
  const close = () => {
    if (open.join("").trim() !== "") parts.push({ type: null, text: open.join("\n") });
    open = [];
  };
  for (const line of words.split("\n")) {
    const kind = listKindOf(line);
    if (kind) {
      close();
      parts.push({ type: kind, text: withoutMark(line) });
    } else if (line.trim() === "") close();
    else open.push(line);
  }
  close();
  if (parts.length === 0) parts.push({ type: null, text: "" });
  return {
    ...before,
    blocks: parts.map(({ type, text }, index) => ({
      // A heading stays one while its words are changed.
      type: type ?? (before.blocks[index]?.type === "heading" ? "heading" : "paragraph"),
      children: piecesOf(text, marksFor(index, text)),
    })),
  };
}

/** The pieces of a text, cut where a line ends. */
function linesOf(children: Piece[]): Piece[][] {
  const lines: Piece[][] = [[]];
  for (const piece of children) {
    if (isMark(piece)) lines[lines.length - 1].push(piece);
    else
      piece.text.split("\n").forEach((text, index) => {
        if (index > 0) lines.push([]);
        if (text) lines[lines.length - 1].push({ text });
      });
  }
  return lines.filter((line) => textOf(line).trim() !== "");
}

/** The kind of list a whole text is, or null. Its headings do not count. */
export function listOfText({ blocks }: TextContent): ListKind | null {
  const kinds = new Set(blocks.filter((block) => block.type !== "heading").map(listOf));
  return kinds.size === 1 ? [...kinds][0] : null;
}

/** Makes every paragraph of a text a line of a list, or a paragraph again when the text is that list already. */
export function toggleListOf(content: TextContent, kind: ListKind): TextContent {
  const off = listOfText(content) === kind;
  return {
    ...content,
    blocks: content.blocks.flatMap((block): Block[] =>
      block.type === "heading"
        ? [block]
        : off
          ? [{ ...block, type: "paragraph" }]
          : linesOf(block.children).map((children) => ({ type: kind, children }))
    ),
  };
}

/** The format of a text: the one saved with it, over one kept in this browser before the API held any. */
export function textStyleOf(widget: WidgetModel, content: TextContent): ResolvedSectionStyle {
  const saved = Object.fromEntries(Object.entries(content.style ?? {}).filter(([, value]) => value !== null)) as SectionStyle;
  return { ...resolvedSectionStyle(widget.sections, "content"), ...saved };
}
