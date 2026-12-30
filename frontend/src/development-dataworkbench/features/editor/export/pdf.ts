// The PDF (owner request 2026-12-29: a download keeps the format of the canvas). Every page of the print copy (the
// cover, the contents, then each page of the report) becomes one page of the file, drawn exactly as it is there. The
// words lie over the picture unseen, at their own places, so they can be found, selected and read aloud, and web
// addresses and the lines of the contents are links. The evidence behind each number comes last, as real text.
//
// A page of the file is the size of a page of the canvas: 1 CSS pixel is 0.75 points.

import type { jsPDF } from "jspdf";

import { plainLetters, type ExportDocument } from "@/development-dataworkbench/domain/report-export";
import { messages } from "@/development-dataworkbench/platform/messages";
import type { ClaimEvidence } from "@/development-dataworkbench/services";

import { readBrandColors, webFontCSS } from "./capture";

const m = messages.export;
const POINT = 0.75;
/** The canvas at twice its size: 240 dots to the inch on a letter sheet. */
const SHARP = 2;
const FONT = "helvetica";
const ADDRESS = /https?:\/\/[^\s;,)]+[^\s;,).]/g;

interface Word {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The fonts of every PDF reader hold the Latin letters only: another letter becomes its nearest one, or goes. */
export const latin = (text: string) =>
  plainLetters(text)
    .replace(/[^\x20-\x7e\xa0-\xff\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u2026\u20ac]/g, (letter) => letter.normalize("NFKD").replace(/[^\x20-\x7e]/g, ""));

/** True when the words can be seen: not a table kept for screen readers, nor a part cut off by its box. */
function isSeen(node: Text, page: DOMRect, rect: DOMRect): boolean {
  if (node.parentElement?.closest(".sr-only, title, desc, style, script")) return false;
  return rect.width > 0 && rect.height > 1 && rect.left >= page.left - 1 && rect.right <= page.right + 1 && rect.top >= page.top - 1 && rect.bottom <= page.bottom + 1;
}

/** The words of a page by line, each with its place in the page, and its web addresses. */
function wordsOf(page: HTMLElement): { lines: Word[]; links: (Word & { url: string })[] } {
  const box = page.getBoundingClientRect();
  const lines: Word[] = [];
  const links: (Word & { url: string })[] = [];
  const range = document.createRange();
  const walker = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    let open: Word | null = null;
    for (const found of node.data.matchAll(/\S+/g)) {
      range.setStart(node, found.index);
      range.setEnd(node, found.index + found[0].length);
      const rect = range.getBoundingClientRect();
      if (!isSeen(node, box, rect)) continue;
      const [x, y] = [rect.left - box.left, rect.top - box.top];
      // The words of a line are one run, so a sentence is copied as a sentence.
      if (open && Math.abs(open.y - y) < 2 && x >= open.x + open.width - 1) {
        open.text += ` ${found[0]}`;
        open.width = x + rect.width - open.x;
      } else lines.push((open = { text: found[0], x, y, width: rect.width, height: rect.height }));
    }
    for (const found of node.data.matchAll(ADDRESS)) {
      range.setStart(node, found.index);
      range.setEnd(node, found.index + found[0].length);
      for (const rect of range.getClientRects())
        if (isSeen(node, box, rect)) links.push({ url: found[0], text: "", x: rect.left - box.left, y: rect.top - box.top, width: rect.width, height: rect.height });
    }
  }
  return { lines, links };
}

function writeUnseen(pdf: jsPDF, { text, x, y, width, height }: Word) {
  const words = latin(text).trim();
  if (!words) return;
  const size = height * POINT * 0.8;
  pdf.setFont(FONT, "normal").setFontSize(size);
  // Stretched to the width it has in the picture, so what is selected is what is marked.
  const natural = pdf.getTextWidth(words);
  pdf.text(words, x * POINT, (y + height * 0.78) * POINT, { renderingMode: "invisible", horizontalScale: natural > 0 ? (width * POINT) / natural : 1 });
}

export async function buildPdf({ doc, evidence }: { doc: ExportDocument; evidence: readonly ClaimEvidence[] }): Promise<Blob> {
  const [{ jsPDF: Pdf }, { toCanvas }, fontEmbedCSS] = await Promise.all([import("jspdf"), import("html-to-image"), webFontCSS()]);
  const sheets = [...document.querySelectorAll<HTMLElement>("[data-print-copy] [data-print-page]")];
  if (sheets.length === 0) throw new Error("There are no pages to print.");
  const { width, height } = doc.pageSize;
  const size: [number, number] = [width * POINT, height * POINT];
  const orientation = width > height ? "landscape" : "portrait";
  const pdf = new Pdf({ unit: "pt", format: size, orientation, compress: true, putOnlyUsedFonts: true });
  pdf.setDocumentProperties({ title: doc.title, creator: doc.brand });
  pdf.setLanguage("en-US");

  for (const [index, sheet] of sheets.entries()) {
    if (index > 0) pdf.addPage(size, orientation);
    const picture = await toCanvas(sheet, {
      pixelRatio: SHARP,
      fontEmbedCSS,
      backgroundColor: "#ffffff",
      width,
      height,
      style: { margin: "0", border: "0" },
    });
    pdf.addImage(picture, "PNG", 0, 0, size[0], size[1], undefined, "FAST");
    const { lines, links } = wordsOf(sheet);
    for (const line of lines) writeUnseen(pdf, line);
    for (const { url, x, y, width: w, height: h } of links) pdf.link(x * POINT, y * POINT, w * POINT, h * POINT, { url });
    const box = sheet.getBoundingClientRect();
    for (const line of sheet.querySelectorAll<HTMLElement>("[data-contents-page]")) {
      const at = line.getBoundingClientRect();
      pdf.link((at.left - box.left) * POINT, (at.top - box.top) * POINT, at.width * POINT, at.height * POINT, { pageNumber: Number(line.dataset.contentsPage) });
    }
  }
  for (const page of doc.pages) for (const item of page.items) pdf.outline.add(null, latin(item.title), { pageNumber: page.number });
  if (evidence.length > 0) writeEvidence(pdf, doc, evidence, size, orientation);
  return pdf.output("blob");
}

// ---------------------------------------------------------------- the evidence

/** The share of the width of each column: value, indicator, economy, period, database, accessed, fingerprint. */
const COLUMNS = [0.12, 0.26, 0.15, 0.09, 0.18, 0.1, 0.1];

function writeEvidence(pdf: jsPDF, doc: ExportDocument, claims: readonly ClaimEvidence[], size: [number, number], orientation: "portrait" | "landscape") {
  const colors = readBrandColors();
  const [margin, foot] = [36, 40];
  const wide = size[0] - 2 * margin;
  const columns = COLUMNS.map((share) => share * wide);
  const left = (at: number) => margin + columns.slice(0, at).reduce((sum, one) => sum + one, 0);
  const line = 10.5;
  const first = pdf.getNumberOfPages() + 1;
  let y = 0;

  const write = (cells: string[][], bold: boolean) => {
    pdf.setFont(FONT, bold ? "bold" : "normal").setFontSize(8).setTextColor(`#${colors.heading}`);
    cells.forEach((lines, at) => {
      // The value is a number: it ends where its column ends.
      const [x, align] = at === 0 ? [left(1) - 10, "right" as const] : [left(at), "left" as const];
      lines.forEach((text, row) => pdf.text(text, x, y + 11 + row * line, { align }));
    });
    y += Math.max(...cells.map((lines) => lines.length)) * line + 7;
    pdf.setDrawColor(`#${colors.line}`).setLineWidth(0.5).line(margin, y, margin + wide, y);
  };
  const cut = (cells: readonly string[]) => cells.map((text, at) => pdf.splitTextToSize(latin(text), columns[at] - 10) as string[]);
  const open = () => {
    pdf.addPage(size, orientation);
    pdf.setFont(FONT, "bold").setFontSize(18).setTextColor(`#${colors.heading}`).text(m.evidence.title, margin, 54);
    y = 70;
    write(m.evidence.columns.map((title) => [title]), true);
  };

  open();
  pdf.outline.add(null, m.evidence.title, { pageNumber: first });
  const sorted = claims.toSorted((a, b) => a.indicator.name.localeCompare(b.indicator.name) || a.economy.name.localeCompare(b.economy.name) || a.period.localeCompare(b.period));
  for (const claim of sorted) {
    pdf.setFont(FONT, "normal").setFontSize(8);
    const cells = cut([
      claim.value, claim.indicator.name, claim.economy.name, claim.period.replace("/", "-"), claim.database.name, claim.retrieved_at.slice(0, 10),
      (claim.fingerprint ?? "").replace("sha256:", "").slice(0, 8),
    ]);
    if (y + Math.max(...cells.map((lines) => lines.length)) * line + 7 > size[1] - foot) open();
    write(cells, false);
  }
  const last = pdf.getNumberOfPages();
  for (let page = first; page <= last; page += 1) {
    pdf.setPage(page).setFont(FONT, "normal").setFontSize(8).setTextColor(`#${colors.muted}`);
    pdf.text(latin(doc.headerTitle), margin, size[1] - 20);
    pdf.text(m.evidence.page(page - first + 1, last - first + 1), size[0] - margin, size[1] - 20, { align: "right" });
  }
}
