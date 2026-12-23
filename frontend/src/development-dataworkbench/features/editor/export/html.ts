// HTML export (J1 step 8): one self-contained web page, with the cover facts, a contents list that
// links to each page, and each widget as the same picture of the print copy that Word and
// PowerPoint use, with its title, description and source as real text. No scripts, no outside
// files: the pictures are inlined. Loaded on demand like the other formats.

import type { ExportDocument } from "@/development-dataworkbench/domain/report-export";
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
    .map(
      (page, index) =>
        `<li><a href="#page-${index + 1}">${esc(page.heading ?? m.pageOf(index + 1, pages.length))}: ${esc(
          page.items.map((item) => item.title).join(", ")
        )}</a></li>`
    )
    .join("");
  const body = pages.length
    ? pages
        .map((page, index) => {
          const items = page.items
            .map((item) => {
              if (item.paragraphs)
                return `<h3>${esc(item.title)}</h3>\n${item.paragraphs.map((text) => `<p>${esc(text)}</p>`).join("\n")}${item.citation ? `\n<p class="desc">${esc(item.citation)}</p>` : ""}`;
              const image = images.get(item.id);
              const alt = [item.title, item.description].filter(Boolean).join(". ");
              return `<figure>
  <h3>${esc(item.title)}</h3>
  ${item.description ? `<p class="desc">${esc(item.description)}</p>` : ""}
  ${
    image
      ? `<img src="${image.dataUrl}" width="${image.width}" height="${image.height}" alt="${esc(alt)}">`
      : ""
  }
  ${item.citation ? `<figcaption>${esc(m.source(item.citation))}</figcaption>` : ""}
  ${item.isSample ? `<p class="sample">${esc(m.sampleFooter)}</p>` : ""}
</figure>`;
            })
            .join("\n");
          return `<section id="page-${index + 1}" aria-labelledby="page-${index + 1}-h">
<h2 id="page-${index + 1}-h">${esc(page.heading ?? m.pageOf(index + 1, pages.length))}</h2>
${items}
</section>`;
        })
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
  main { max-width: 1040px; margin: 0 auto; padding: 24px; }
  nav li { margin: 4px 0; }
  a { color: #${colors.navy}; }
  a:focus-visible { outline: 3px solid #${colors.splash}; outline-offset: 2px; }
  section { border-top: 1px solid #${colors.line}; padding-top: 24px; margin-top: 32px; }
  figure { margin: 0 0 32px; }
  figure h3 { margin: 0 0 4px; }
  .desc, figcaption, .sample, .note { color: #${colors.muted}; font-size: .875rem; }
  img { max-width: 100%; height: auto; border: 1px solid #${colors.line}; border-radius: 8px; }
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
