import type { CSSProperties } from "react";
import type { Piece, TextContent, TextStyle } from "@/atlas/services/types";

type Block = TextContent["blocks"][number];

const fonts = { sans: '"Open Sans", sans-serif', serif: "Georgia, serif", mono: '"Roboto Mono", monospace' };
const fontSizes = [10, 12, 16, 18, 24, 32, 48];

export function textStyle(style?: TextStyle): CSSProperties {
  if (!style) return {};
  const decorations = [style.underline && "underline", style.strike && "line-through"].filter(Boolean).join(" ");
  return {
    color: style.color, fontFamily: style.family && fonts[style.family], fontSize: style.size,
    fontWeight: style.bold === undefined ? undefined : style.bold ? 700 : 400,
    fontStyle: style.italic === undefined ? undefined : style.italic ? "italic" : "normal",
    textDecoration: decorations || (style.underline === false || style.strike === false ? "none" : undefined),
  };
}

const tags = { paragraph: "p", heading: "h2", heading1: "h2", heading2: "h3", bullets: "ul", numbered: "ol", quote: "blockquote", rule: "hr" } as const;
const blockType = { P: "paragraph", DIV: "paragraph", H1: "heading1", H2: "heading1", H3: "heading2", H4: "heading2",
  BLOCKQUOTE: "quote", UL: "bullets", OL: "numbered", HR: "rule" } as const;

export function linesOf(pieces: Piece[]): Piece[][] {
  const lines: Piece[][] = [[]];
  for (const piece of pieces) {
    if (!("text" in piece)) lines.at(-1)?.push(piece);
    else piece.text.split("\n").forEach((text, index) => {
      if (index) lines.push([]);
      if (text) lines.at(-1)?.push({ ...piece, text });
    });
  }
  return lines;
}

function insertPieces(node: HTMLElement, pieces: Piece[]) {
  for (const piece of pieces) {
    const span = document.createElement("span");
    const { fontSize, fontWeight, ...style } = textStyle(piece.style);
    Object.assign(span.style, style);
    if (fontSize) span.style.fontSize = `${fontSize}px`;
    if (fontWeight) span.style.fontWeight = String(fontWeight);
    if ("claim" in piece) {
      span.dataset.claim = piece.claim;
      span.dataset.display = piece.display;
      span.dataset.verified = String(piece.verified);
      span.textContent = piece.display;
    } else piece.text.split("\n").forEach((text, index) => {
      if (index) span.append(document.createElement("br"));
      span.append(text);
    });
    node.append(span);
  }
  if (!node.hasChildNodes() && node.tagName !== "HR") node.append(document.createElement("br"));
}

export function paintText(root: HTMLElement, text: TextContent) {
  const elements = text.blocks.map((block) => {
    const tag = tags[block.type];
    const element = document.createElement(tag);
    if (block.align) element.style.textAlign = block.align === "start" ? "left" : block.align === "end" ? "right" : block.align;
    if (tag === "ul" || tag === "ol") {
      for (const parts of linesOf(block.children)) {
        const line = document.createElement("li");
        insertPieces(line, parts);
        element.append(line);
      }
    } else if (tag !== "hr") insertPieces(element, block.children);
    return element;
  });
  root.replaceChildren(...elements);
}

function colorHex(value: string) {
  if (/^#[\da-f]{6}$/i.test(value)) return value;
  const rgb = /^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/.exec(value);
  return rgb ? "#" + rgb.slice(1).map((part) => Number(part).toString(16).padStart(2, "0")).join("") : undefined;
}

function inlineStyle(element: HTMLElement, inherited: TextStyle): TextStyle {
  const css = element.style;
  const style = { ...inherited };
  const legacy = Number(element.getAttribute("size"));
  const size = css.fontSize.endsWith("px") ? Math.round(parseFloat(css.fontSize)) : fontSizes[legacy - 1];
  const color = colorHex(css.color || element.getAttribute("color") || "");
  const family = (css.fontFamily || element.getAttribute("face") || "").toLowerCase();
  if (size >= 10 && size <= 96) style.size = size;
  if (color) style.color = color;
  if (family) style.family = family.includes("mono") ? "mono" : family.includes("georgia") || family === "serif" ? "serif" : "sans";
  if (element.matches("b,strong") || css.fontWeight === "bold" || Number(css.fontWeight) >= 600) style.bold = true;
  else if (css.fontWeight) style.bold = false;
  if (element.matches("i,em") || css.fontStyle === "italic") style.italic = true;
  else if (css.fontStyle === "normal") style.italic = false;
  if (element.matches("u") || css.textDecoration.includes("underline")) style.underline = true;
  if (element.matches("s,strike,del") || css.textDecoration.includes("line-through")) style.strike = true;
  return style;
}

function alignment(value: string | null): Block["align"] {
  if (value === "center" || value === "justify") return value;
  if (value === "left" || value === "start") return "start";
  if (value === "right" || value === "end") return "end";
}

function partsOf(node: Node, inherited: TextStyle = {}): Piece[] {
  const style = (value: TextStyle) => Object.keys(value).length ? { style: value } : {};
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ? [{ text: node.textContent, ...style(inherited) }] : [];
  if (!(node instanceof HTMLElement) || node.matches("script,style,iframe,object,svg")) return [];
  const next = inlineStyle(node, inherited);
  if (node.tagName === "BR") return [{ text: "\n" }];
  if (node.dataset.claim && node.dataset.display === node.textContent) {
    return [{ claim: node.dataset.claim, display: node.dataset.display, verified: node.dataset.verified === "true",
      ...style(node.firstElementChild instanceof HTMLElement ? inlineStyle(node.firstElementChild, next) : next) }];
  }
  return Array.from(node.childNodes).flatMap((child) => partsOf(child, next));
}

function compact(pieces: Piece[]): Piece[] {
  const result: Piece[] = [];
  for (const piece of pieces) {
    const previous = result.at(-1);
    if ("text" in piece && previous && "text" in previous && JSON.stringify(piece.style) === JSON.stringify(previous.style)
      && previous.text.length + piece.text.length <= 5000) previous.text += piece.text;
    else if ("text" in piece && piece.text.length > 5000) {
      for (let index = 0; index < piece.text.length; index += 5000) result.push({ ...piece, text: piece.text.slice(index, index + 5000) });
    } else result.push(piece);
  }
  return result.slice(0, 500);
}

export function readText(root: HTMLElement): TextContent {
  const blocks: Block[] = [];
  let inline: Piece[] = [];
  const addInline = () => {
    if (inline.length) blocks.push({ type: "paragraph", children: compact(inline) });
    inline = [];
  };
  const read = (node: Node, inherit?: Block["align"]) => {
    const tag = node instanceof HTMLElement ? node.tagName as keyof typeof blockType : null;
    const type = tag ? blockType[tag] : undefined;
    if (!type || !(node instanceof HTMLElement)) {
      inline.push(...partsOf(node));
      return;
    }
    addInline();
    const align = alignment(node.style.textAlign || node.getAttribute("align")) ?? inherit;
    if (node.tagName === "DIV" && [...node.children].some((child) => child.tagName in blockType)) {
      node.childNodes.forEach((child) => read(child, align));
      addInline();
      return;
    }
    const children = type === "rule" ? [] : type === "bullets" || type === "numbered"
      ? Array.from(node.children).flatMap((child, index) => [...index ? [{ text: "\n" }] : [], ...partsOf(child)])
      : partsOf(node);
    if (children.length === 1 && "text" in children[0] && children[0].text === "\n") children.length = 0;
    blocks.push({ type, children: compact(children), ...(align ? { align } : {}) });
  };
  root.childNodes.forEach((node) => read(node));
  addInline();
  return { format: "richtext", blocks: blocks.slice(0, 200) };
}
