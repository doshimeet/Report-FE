// HTML export (J1 step 8): one self-contained web page, with the cover facts, a contents list that links to each widget,
// and the report in the layout of the canvas (owner request 2026-12-29): the same rows, with each widget at its own
// width. A text is real text in its own format. Any other widget is the picture of the print copy that Word and
// PowerPoint use, with its words as alt text. On a narrow screen the widgets of a row stand under each other. No
// scripts, no outside files. Loaded on demand like the other formats.

import { edgeWords, edgeZones, type EdgePlace } from "@/development-dataworkbench/domain/page-edges";
import { rowsOf, sourceText, type ExportDocument, type ExportItem, type ExportText } from "@/development-dataworkbench/domain/report-export";
import { messages } from "@/development-dataworkbench/platform/messages";

import type { BrandColors, WidgetImage } from "./capture";

const m = messages.export;

function esc(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const FAMILY = { sans: "inherit", serif: "Georgia, serif", mono: "ui-monospace, monospace" };

/** A text as on the canvas: its headings, paragraphs and lists, in the format its author chose. */
function textHtml({ blocks, style }: ExportText, colors: BrandColors): string {
  const css = `font-size:${style.size}px;font-family:${FAMILY[style.family]};font-weight:${style.bold ? 700 : 400};font-style:${style.italic ? "italic" : "normal"};text-align:${style.align};color:#${colors[style.color]}`;
  const out: string[] = [];
  let open: "ul" | "ol" | null = null;
  for (const { type, text } of blocks) {
    const list = type === "bullet" ? "ul" : type === "number" ? "ol" : null;
    if (open && open !== list) out.push(`</${open}>`);
    if (list && open !== list) out.push(`<${list}>`);
    open = list;
    const words = esc(text).replace(/\n/g, "<br>");
    out.push(list ? `<li>${words}</li>` : type === "heading" ? `<h4 style="font-size:${style.size + 2}px">${words}</h4>` : `<p>${words}</p>`);
  }
  if (open) out.push(`</${open}>`);
  return `<div class="text" style="${css}">${out.join("")}</div>`;
}

/** Text with its web addresses as links. */
const linked = (text: string) => esc(text).replace(/https?:\/\/[^\s;,)]+[^\s;,).]/g, (url) => `<a href="${url}">${url}</a>`);

export function buildHtml({
  doc,
  images,
  logo,
  colors,
}: {
  doc: ExportDocument;
  images: Map<string, WidgetImage>;
  logo: string | null;
  colors: BrandColors;
}): Blob {
  const pages = doc.pages.filter((page) => page.items.length > 0);
  const contents = pages
    .flatMap((page) => page.items)
    .map((item) => `<li><a href="#${esc(item.id)}">${esc(item.title)}</a></li>`)
    .join("");
  const widget = (item: ExportItem) => {
    const box = `id="${esc(item.id)}" class="widget" style="flex-basis:${item.box.width}px"`;
    if (item.text)
      return `<section ${box}>${item.text.heading ? `<h2>${esc(item.text.heading)}</h2>` : ""}${textHtml(item.text, colors)}${
        item.citation ? `<p class="source">${linked(item.citation)}</p>` : ""
      }</section>`;
    const image = images.get(item.id);
    const alt = [item.title, item.description, item.citation && sourceText(item.citation, m.source)].filter(Boolean).join(". ");
    return `<figure ${box}><h3 class="unseen">${esc(item.title)}</h3>${
      image ? `<img src="${image.dataUrl}" width="${image.width}" height="${image.height}" alt="${esc(alt)}">` : `<p>${esc(alt)}</p>`
    }</figure>`;
  };
  /** The header or footer of a page, as the canvas has it. */
  const edge = (place: EdgePlace, number: number) =>
    `<div class="edge ${place}">${edgeZones(place, doc.edges)
      .map(({ edge: one, from, to }) => {
        const { style } = one;
        return `<span style="flex:${to - from} 1 0;font-size:${style.size}px;font-family:${FAMILY[style.family]};font-weight:${style.bold ? 700 : 400};font-style:${style.italic ? "italic" : "normal"};text-align:${style.align};color:#${colors[style.color]}">${esc(edgeWords(one, number, doc.totalPages))}</span>`;
      })
      .join("")}</div>`;
  const body = pages.length
    ? pages
        .map(
          (page, index) =>
            `<section class="page" aria-label="${esc(m.pageOf(index + 1, pages.length))}">\n${edge("header", page.number)}\n${rowsOf(page.items)
              .map((row) => `<div class="row">${row.map(widget).join("")}</div>`)
              .join("\n")}\n${edge("footer", page.number)}\n</section>`
        )
        .join("\n")
    : `<p>${esc(m.emptyReport)}</p>`;

  const facts = doc.facts
    .map((fact) => `<div><dt>${esc(fact.label)}</dt><dd>${esc(fact.value)}</dd></div>`)
    .join("");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(doc.title)}</title>
<style>
  body { margin: 0; font-family: "Geist", system-ui, sans-serif; color: #${colors.heading}; background: #fff; line-height: 1.5; }
  header.cover { background: #${colors.cover}; color: #fff; padding: 48px 24px; }
  header.cover .brand { display: flex; gap: 12px; align-items: center; font-weight: 600; }
  header.cover h1 { font-size: 2rem; line-height: 1.2; margin: 24px 0 8px; }
  header.cover dl { display: flex; flex-wrap: wrap; gap: 16px 32px; margin: 24px 0 0; }
  header.cover dt { font-size: .75rem; text-transform: uppercase; opacity: .8; }
  header.cover dd { margin: 0; font-weight: 600; }
  main { max-width: 960px; margin: 0 auto; padding: 24px; }
  nav li { margin: 4px 0; }
  a { color: #${colors.navy}; }
  a:focus-visible { outline: 3px solid #${colors.splash}; outline-offset: 2px; }
  .page { margin-top: 48px; }
  .edge { display: flex; gap: 24px; align-items: center; min-height: 24px; }
  .edge span { min-width: 0; }
  .edge.header { border-bottom: 2px solid #${colors.navy}; padding-bottom: 12px; margin-bottom: 24px; }
  .edge.footer { border-top: 1px solid #${colors.line}; padding-top: 6px; }
  .row { display: flex; gap: 24px; align-items: flex-start; margin-bottom: 24px; }
  .widget { flex: 0 1 auto; min-width: 0; margin: 0; }
  .widget h2 { font-size: 24px; line-height: 32px; margin: 0 0 8px; }
  .text p, .text h4 { margin: 0 0 4px; white-space: normal; }
  .text ul, .text ol { margin: 0 0 4px; padding-inline-start: 1.5em; }
  .source, .note { color: #${colors.muted}; font-size: .75rem; margin: 4px 0 0; overflow-wrap: anywhere; }
  .unseen { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  img { display: block; max-width: 100%; height: auto; }
  @media (max-width: 720px) { .row { flex-direction: column; } .widget { flex-basis: auto !important; width: 100%; } }
  @media print { .page { break-before: page; } }
</style>
</head>
<body>
<header class="cover">
  <div class="brand">${logo ? `<img src="${logo}" alt="" width="40" height="40" style="border:0">` : ""}<span>${esc(doc.brand)}</span></div>
  <h1>${esc(doc.title)}</h1>
  ${doc.subtitle ? `<p>${esc(doc.subtitle)}</p>` : ""}
  <dl>${facts}</dl>
</header>
<main>
  ${doc.hasSample ? `<p class="note">${esc(m.sampleNote)}</p>` : ""}
  <nav aria-labelledby="contents-h"><h2 id="contents-h">${esc(m.contents)}</h2><ol>${contents}</ol></nav>
  ${body}
</main>
</body>
</html>
`;
  return new Blob([html], { type: "text/html;charset=utf-8" });
}
