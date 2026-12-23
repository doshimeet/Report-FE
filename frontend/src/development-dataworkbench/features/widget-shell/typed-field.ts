import { continueList, toggleLines, type ListKind, type TypedText } from "@/development-dataworkbench/domain/list-lines";

// The words and the selection of a text being typed on the page. The browser may keep a line break as a
// character or as a <br>, so both count as one character.

function readField(field: HTMLElement): TypedText | null {
  const selection = window.getSelection();
  const range = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;
  if (!range || !field.contains(range.startContainer) || !field.contains(range.endContainer)) return null;
  let text = "";
  let start = -1;
  let end = -1;
  const visit = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      if (node === range.startContainer) start = text.length + range.startOffset;
      if (node === range.endContainer) end = text.length + range.endOffset;
      text += (node as Text).data;
      return;
    }
    if (node.nodeName === "BR") {
      text += "\n";
      return;
    }
    node.childNodes.forEach((child, index) => {
      if (node === range.startContainer && index === range.startOffset) start = text.length;
      if (node === range.endContainer && index === range.endOffset) end = text.length;
      visit(child);
    });
    if (node === range.startContainer && start < 0) start = text.length;
    if (node === range.endContainer && end < 0) end = text.length;
  };
  visit(field);
  return { text, start, end };
}

function writeField(field: HTMLElement, next: TypedText) {
  // A break at the very end needs one more, or the caret has no line to stand on.
  const node = document.createTextNode(next.text.endsWith("\n") || next.text === "" ? `${next.text}\n` : next.text);
  field.replaceChildren(node);
  const range = document.createRange();
  range.setStart(node, Math.min(next.start, node.length));
  range.collapse(true);
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}

/** Makes the selected lines of the text a list, or plain again. */
export function toggleFieldList(field: HTMLElement, kind: ListKind) {
  const now = readField(field);
  if (now) writeField(field, toggleLines(now, kind));
}

/** Enter inside a list. False when the caret is in no list, so Enter does what it always does. */
export function continueFieldList(field: HTMLElement): boolean {
  const now = readField(field);
  const next = now && continueList(now);
  if (!next) return false;
  writeField(field, next);
  return true;
}

/** The text being typed in this widget, or null. */
export function typedFieldOf(widgetId: string): HTMLElement | null {
  const active = document.activeElement;
  return active instanceof HTMLElement && active.matches("[data-inline-text]") && active.closest(`[data-editing-widget="${CSS.escape(widgetId)}"]`)
    ? active
    : null;
}
