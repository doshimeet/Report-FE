// Pure TypeScript: no React in the domain layer (R-28).
//
// How the search of the workbench matches words (owner request 2026-12-30): every typed word must be found, capitals and
// accents do not matter, and a match in the title comes before one in the text.

/** The text in small letters without accents, and as long as it was, so a place in one is the same place in the other. */
const fold = (text: string) => text.replace(/[^\x00-\x40\x5b-\x7f]/g, (letter) => letter.normalize("NFD").charAt(0).toLowerCase().charAt(0));

export function searchWords(query: string): string[] {
  return [...new Set(fold(query).split(/\s+/).filter(Boolean))];
}

export interface Searchable {
  title: string;
  /** What it says, searched as well. */
  text?: string;
}

export interface Match {
  /** 3: the title starts with the words. 2: the title has them. 1: some are only in the text. */
  rank: 1 | 2 | 3;
  /** The part of the text around the match, when the title does not have every word. */
  line?: string;
}

const LINE_BEFORE = 32;
const LINE_LENGTH = 96;

/** The words around the first match, cut at spaces. */
function lineAround(text: string, folded: string, words: string[]): string | undefined {
  const places = words.map((word) => folded.indexOf(word)).filter((at) => at >= 0);
  if (places.length === 0) return undefined;
  const at = Math.min(...places);
  const space = at > LINE_BEFORE ? text.indexOf(" ", at - LINE_BEFORE) : -1;
  const start = at <= LINE_BEFORE ? 0 : space >= 0 && space < at ? space + 1 : at;
  const last = text.lastIndexOf(" ", start + LINE_LENGTH);
  const end = start + LINE_LENGTH >= text.length ? text.length : last > at ? last : start + LINE_LENGTH;
  return `${start > 0 ? "…" : ""}${text.slice(start, end)}${end < text.length ? "…" : ""}`;
}

export function matchOf({ title, text = "" }: Searchable, words: string[]): Match | null {
  const name = fold(title);
  if (words.every((word) => name.includes(word))) return { rank: name.startsWith(words[0] ?? "") ? 3 : 2 };
  const plain = text.replace(/\s+/g, " ").trim();
  const folded = fold(plain);
  if (!words.every((word) => name.includes(word) || folded.includes(word))) return null;
  return { rank: 1, line: lineAround(plain, folded, words) };
}

/** The text cut where the words are found, to mark them. */
export function markedParts(text: string, words: string[]): { text: string; hit: boolean }[] {
  const folded = fold(text);
  const hits = new Array<boolean>(text.length).fill(false);
  for (const word of words) {
    for (let at = folded.indexOf(word); at >= 0; at = folded.indexOf(word, at + word.length)) hits.fill(true, at, at + word.length);
  }
  const parts: { text: string; hit: boolean }[] = [];
  for (let i = 0; i < text.length; i++) {
    const last = parts.at(-1);
    if (last && last.hit === hits[i]) last.text += text[i];
    else parts.push({ text: text[i], hit: hits[i] });
  }
  return parts;
}
