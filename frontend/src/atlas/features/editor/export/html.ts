// HTML export (J1 step 8): one self-contained web page, with the cover facts, a contents list that
// links to each page, and each widget as the same picture of the print copy that Word and
// PowerPoint use, with its title, description and source as real text. No scripts, no outside
// files: the pictures are inlined. Loaded on demand like the other formats.

import type { ExportDocument, ExportItem } from "@/atlas/domain/report-export";
import { safeLink, tableRows } from "@/atlas/domain/studio-widget";
import { messages } from "@/atlas/platform/messages";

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
  const all = pages.flatMap((page) => page.items);
  const sources = [...new Set(all.flatMap((item) => [item.citation, ...(item.children ?? []).map((child) => child.citation)]).filter(Boolean))];
  const lines = (text = "") => esc(text).replace(/\n/g, "<br>");
  function figure(item: ExportItem, level = 3, offset?: [number, number]): string {
    const image = images.get(item.id);
    const studio = item.studio;
    const src = safeLink(studio?.url);
    const imageHtml = image ? `<img src="${image.dataUrl}" width="${image.width}" height="${image.height}" alt="${esc(item.description || item.title)}">` : "";
    const children = item.children ?? [];
    let content = item.textBlocks ? item.textBlocks.map((block) => {
      if (block.type === "bullets" || block.type === "numbered") {
        const list = block.type === "bullets" ? "ul" : "ol";
        return `<${list}>${block.text.split("\n").filter(Boolean).map((line) => `<li>${esc(line)}</li>`).join("")}</${list}>`;
      }
      const tag = block.type === "quote" ? "blockquote" : block.type.startsWith("heading") ? `h${level + 1}` : "p";
      return `<${tag}>${lines(block.text)}</${tag}>`;
    }).join("") : imageHtml;
    switch (studio?.kind) {
      case "container": {
        const columns = studio.layout === "row" ? children.length : ["grid", "columns"].includes(studio.layout ?? "") ? studio.columns ?? 2 : 1;
        const firstColumn = studio.first_column ?? 50;
        const tracks = studio.layout === "columns" && columns === 2
          ? `minmax(0,${firstColumn}fr) minmax(0,${100 - firstColumn}fr)` : `repeat(${Math.max(1, Math.min(30, columns))},minmax(0,1fr))`;
        const layered = studio.layout === "layered";
        content = `<div class="composition ${layered ? "layered" : ""}" style="--tracks:${tracks};gap:${studio.gap ?? 12}px">${children.map((child, index) =>
          figure(child, 4, layered ? studio.offsets?.[child.id] ?? [index * 14, index * 10] : undefined)).join("")}</div>`;
        break;
      }
      case "view-switcher": {
        const active = children.find((child) => child.id === studio.selection) ?? children[0];
        content = children.map((child) => `<details${child === active ? " open" : ""}><summary>${esc(child.title)}</summary>${figure(child, 4)}</details>`).join("");
        break;
      }
      case "contents":
        content = `<ol>${all.filter((entry) => entry.id !== item.id).map((entry) => `<li><a href="#widget-${esc(entry.id)}">${esc(entry.title)}</a></li>`).join("")}</ol>`;
        break;
      case "sources":
        content = `<ul>${[...new Set([...sources, ...(studio.body ?? "").split("\n").filter(Boolean)])].map((source) => `<li>${esc(source)}</li>`).join("")}</ul>`;
        break;
      case "manual-table": {
        const [columns, ...rows] = tableRows(studio.body);
        content = columns ? `<div class="scroll"><table><thead><tr>${columns.map((column) => `<th scope="col">${esc(column)}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${esc(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : "";
        break;
      }
      case "image": case "video": case "audio": case "link": {
        const image = studio.image ? `<img src="${esc(studio.image)}" alt="${esc(studio.label ?? "")}">` : "";
        const media = !src ? image : studio.kind === "video"
          ? `<video controls preload="none" src="${esc(src)}"${studio.image ? ` poster="${esc(studio.image)}"` : ""} aria-label="${esc(studio.label || item.title)}"></video>`
          : studio.kind === "audio" ? `<audio controls preload="none" src="${esc(src)}" aria-label="${esc(studio.label || item.title)}"></audio>` : image;
        content = media + (src ? `<p><a href="${esc(src)}">${esc(studio.label || `Open ${studio.kind}`)}</a></p>` : "") +
          (studio.credit ? `<p>${esc(studio.credit)}</p>` : "") + (studio.body ? `<p>${lines(studio.body)}</p>` : "");
        break;
      }
      case "filter":
        content = `<p>${esc(studio.label || item.title)}: ${esc(studio.selection || "All")}</p>`;
        break;
      case "value": case "footnote":
        content = `<p>${lines(studio.body)}</p>${studio.label ? `<p>${esc(studio.label)}</p>` : ""}`;
        break;
    }
    const style = [studio ? `padding:${studio.padding ?? 12}px;text-align:${studio.align ?? "left"};font-size:${studio.font_size ?? 18}px;color:${esc(studio.color ?? "inherit")};background:${esc(studio.background ?? "white")}` : "",
      offset ? `--offset-left:${offset[0]}px;--offset-top:${offset[1]}px` : ""].filter(Boolean).join(";");
    return `<figure id="widget-${esc(item.id)}"${style ? ` style="${style}"` : ""}>
<h${level}>${esc(item.title)}</h${level}>
${item.description ? `<p class="desc">${esc(item.description)}</p>` : ""}${content}
${studio?.caption ? `<figcaption>${esc(studio.caption)}</figcaption>` : ""}
${item.citation ? `<figcaption>${esc(m.source(item.citation))}</figcaption>` : ""}
${item.evidenceLinks?.length ? `<ul>${item.evidenceLinks.map((link) =>
    `<li><a href="${esc(link.url)}">${esc(link.label)}</a></li>`).join("")}</ul>` : ""}
${item.isSample ? `<p class="sample">${esc(m.sampleFooter)}</p>` : ""}</figure>`;
  }
  const contents = pages
    .map(
      (page, index) =>
        `<li><a href="#page-${index + 1}">${esc(m.pageOf(index + 1, pages.length))}: ${esc(
          page.items.map((item) => item.title).join(", ")
        )}</a></li>`
    )
    .join("");
  const body = pages.length
    ? pages
        .map((page, index) => {
          const items = page.items.map((item) => figure(item)).join("\n");
          return `<section id="page-${index + 1}" aria-labelledby="page-${index + 1}-h">
<h2 id="page-${index + 1}-h">${esc(m.pageOf(index + 1, pages.length))}</h2>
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
  body { margin: 0; font-family: "Open Sans", system-ui, sans-serif; color: #${colors.heading}; background: #fff; line-height: 1.5; }
  header.cover { background: #${colors.navy}; color: #fff; padding: 48px 24px; }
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
  .composition { display: grid; grid-template-columns: var(--tracks); }
  .composition > figure { min-width: 0; margin: 0; border: 1px solid #${colors.line}; }
  .layered > figure { grid-area: 1 / 1; background: white; margin: var(--offset-top, 0) 0 0 var(--offset-left, 0); }
  .scroll { overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; }
  th, td { padding: .375rem .5rem; border: 1px solid #${colors.line}; text-align: start; }
  summary { cursor: pointer; }
  video, audio { max-width: 100%; }
  @media (max-width: 620px) { .composition { grid-template-columns: 1fr; } .layered > figure { grid-area: auto; margin: 0; } }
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
