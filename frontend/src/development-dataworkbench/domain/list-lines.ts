// Pure TypeScript: no React in the domain layer (R-28).
//
// Lists in a typed text (owner request 2026-12-23): a line that starts with a bullet or a number is one line
// of a list. The same rules serve the keyboard ("- " starts a list, Enter goes on with it) and the toolbar.

export type ListKind = "bullet" | "number";

const BULLET = /^\s*[•\-*]\s+/;
const NUMBER = /^\s*\d{1,2}[.)]\s+/;

export function listKindOf(line: string): ListKind | null {
  return BULLET.test(line) ? "bullet" : NUMBER.test(line) ? "number" : null;
}

export const withoutMark = (line: string) => line.replace(BULLET, "").replace(NUMBER, "");

/** The mark of a line: `at` is its place in its list, from 1. */
export const markOf = (kind: ListKind, at: number) => (kind === "bullet" ? "• " : `${at}. `);

/** Numbers the lines of each list from 1, one after another. A blank line between two lines keeps the list. */
function numbered(lines: string[]): string[] {
  let at = 0;
  return lines.map((line) => {
    if (listKindOf(line) === "number") return markOf("number", (at += 1)) + withoutMark(line);
    if (line.trim() !== "") at = 0;
    return line;
  });
}

export interface TypedText {
  text: string;
  /** The selection, as places in the text. */
  start: number;
  end: number;
}

const lineAt = (text: string, place: number) => text.slice(0, place).split("\n").length - 1;

/** Turns the selected lines into a list of this kind, or back into text when they all are one already. */
export function toggleLines({ text, start, end }: TypedText, kind: ListKind): TypedText {
  const lines = text.split("\n");
  const first = lineAt(text, start);
  const last = lineAt(text, end);
  const chosen = lines.slice(first, last + 1);
  const filled = chosen.some((line) => line.trim() !== "");
  const all = filled && chosen.every((line) => line.trim() === "" || listKindOf(line) === kind);
  const next = numbered(
    lines.map((line, index) => {
      if (index < first || index > last || (filled && line.trim() === "")) return line;
      return all ? withoutMark(line) : markOf(kind, 1) + withoutMark(line);
    })
  );
  const caret = next.slice(0, last + 1).join("\n").length;
  return { text: next.join("\n"), start: caret, end: caret };
}

/** Enter in a list: the next line goes on with it, and Enter on an empty line of a list ends it. Null outside a list. */
export function continueList({ text, start, end }: TypedText): TypedText | null {
  const lines = text.split("\n");
  const at = lineAt(text, start);
  const kind = listKindOf(lines[at]);
  if (!kind) return null;
  const from = lines.slice(0, at).reduce((sum, line) => sum + line.length + 1, 0);
  if (withoutMark(lines[at]).trim() === "") {
    const rest = [...lines.slice(0, at), "", ...lines.slice(at + 1)];
    return { text: numbered(rest).join("\n"), start: from, end: from };
  }
  // In front of the words of the line there is nothing to carry on.
  if (start - from < lines[at].length - withoutMark(lines[at]).length) return null;
  const made = `${text.slice(0, start)}\n${markOf(kind, 1)}${text.slice(end).replace(/^ +/, "")}`.split("\n");
  const next = numbered(made);
  const place = next.slice(0, at + 1).join("\n").length + 1 + (next[at + 1].length - withoutMark(next[at + 1]).length);
  return { text: next.join("\n"), start: place, end: place };
}
