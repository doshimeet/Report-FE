// The PowerPoint file (owner request 2026-12-10, overrides R-36 "Export is PDF only"): a title
// slide, a contents slide whose lines link to their slides, then one slide per widget: its title
// and its picture (alt text and speaker notes carry its words, R-01). Every slide after the title has the
// brand bar on top and the brand, sample note and slide number at the bottom. 16:9.

import type { ExportDocument } from "@/atlas/domain/report-export";
import { safeLink, tableRows } from "@/atlas/domain/studio-widget";
import { messages } from "@/atlas/platform/messages";

import type { BrandColors, WidgetImage } from "./capture";

const m = messages.export;
const FONT = "Arial";
const W = 13.333;
const H = 7.5;
const MASTER = "ATLAS_CONTENT";

export async function buildPptx({
  doc,
  images,
  logo,
  colors,
}: {
  doc: ExportDocument;
  images: Map<string, WidgetImage>;
  logo: string | null;
  colors: BrandColors;
}): Promise<Blob> {
  const { default: PptxGenJS } = await import("pptxgenjs");
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.title = doc.title;
  pptx.company = doc.brand;
  pptx.theme = { headFontFace: FONT, bodyFontFace: FONT };

  pptx.defineSlideMaster({
    title: MASTER,
    background: { color: "FFFFFF" },
    objects: [
      { rect: { x: 0, y: 0, w: W, h: 0.12, fill: { color: colors.navy } } },
      { line: { x: 0.5, y: H - 0.55, w: W - 1, h: 0, line: { color: colors.line, width: 0.75 } } },
      {
        text: {
          text: doc.hasSample ? `${doc.brand}  ·  ${m.sampleFooter}` : doc.brand,
          options: { x: 0.5, y: H - 0.5, w: 8, h: 0.35, fontFace: FONT, fontSize: 10, color: colors.muted },
        },
      },
    ],
    slideNumber: { x: W - 1.3, y: H - 0.5, w: 0.8, h: 0.35, fontFace: FONT, fontSize: 10, color: colors.muted, align: "right" },
  });

  // Title slide: navy, with the brand, an accent bar, the title, subtitle and facts.
  const title = pptx.addSlide();
  title.background = { color: colors.navy };
  if (logo) title.addImage({ data: logo, x: 0.7, y: 0.6, w: 0.6, h: 0.6, altText: doc.brand });
  title.addText(doc.brand, { x: logo ? 1.45 : 0.7, y: 0.6, w: 8, h: 0.6, fontFace: FONT, fontSize: 18, bold: true, color: "FFFFFF" });
  title.addShape(pptx.ShapeType.rect, { x: 0.7, y: 2.6, w: 1.2, h: 0.09, fill: { color: colors.splash }, line: { color: colors.splash } });
  title.addText(doc.title, {
    x: 0.7, y: 2.85, w: W - 1.4, h: 1.6, fontFace: FONT, fontSize: 40, bold: true, color: "FFFFFF", valign: "top", fit: "shrink",
  });
  if (doc.subtitle)
    title.addText(doc.subtitle, { x: 0.7, y: 4.5, w: W - 1.4, h: 0.6, fontFace: FONT, fontSize: 20, color: "DDE6EE" });
  if (doc.facts.length)
    title.addText(
      doc.facts.map((fact, i) => ({
        text: `${fact.label}: ${fact.value}`,
        options: { breakLine: i < doc.facts.length - 1 },
      })),
      { x: 0.7, y: 5.3, w: W - 1.4, h: 1.2, fontFace: FONT, fontSize: 14, color: "FFFFFF", valign: "top" }
    );
  if (doc.hasSample)
    title.addText(`${m.titleSlideNote}. ${m.sampleNote}`, {
      x: 0.7, y: H - 0.7, w: W - 1.4, h: 0.4, fontFace: FONT, fontSize: 11, italic: true, color: "C9D6E2",
    });

  // Contents: numbered, two columns past eight lines, each line links to its slide (3, 4, ...).
  const items = doc.pages.flatMap((page) => page.items);
  const contents = pptx.addSlide({ masterName: MASTER });
  contents.addText(m.contents, { x: 0.5, y: 0.4, w: W - 1, h: 0.8, fontFace: FONT, fontSize: 32, bold: true, color: colors.heading });

  const box = { x: 0.5, y: 1.25, w: W - 1, h: 4.75 };
  const firstSlides: number[] = [];
  let nextSlide = 3;
  for (const item of items) {
    firstSlides.push(nextSlide++);
    const slide = pptx.addSlide({ masterName: MASTER });
    slide.addText(item.title, { x: 0.5, y: 0.35, w: W - 1, h: 0.8, fontFace: FONT, fontSize: 26, bold: true, color: colors.heading, fit: "shrink" });
    const image = images.get(item.id);
    const studio = item.studio;
    const rows = studio?.kind === "manual-table" ? tableRows(studio.body) : [];
    const text = item.text ?? (studio?.kind === "value" || studio?.kind === "footnote"
      ? [studio.body, studio.label, studio.caption].filter(Boolean).join("\n") : undefined);
    if (rows.length) {
      slide.addTable(rows.map((row, index) => row.map((text) => ({ text, options: { bold: index === 0 } }))),
        { ...box, fontSize: 12, margin: 0.1, autoPage: true, autoPageRepeatHeader: true });
      nextSlide += slide.newAutoPagedSlides.length;
    } else if (text !== undefined) {
      slide.addText(text, { ...box, fontSize: studio?.kind === "value" ? 30 : 18, valign: "top", fit: "shrink" });
    } else if (studio?.kind === "shape" || studio?.kind === "line-rule" || studio?.kind === "connector") {
      const shape = studio.kind === "shape" ? studio.variant === "ellipse" ? pptx.ShapeType.ellipse
        : studio.variant === "diamond" ? pptx.ShapeType.diamond : pptx.ShapeType.rect : pptx.ShapeType.line;
      slide.addShape(shape, { x: 2, y: 2.1, w: 9.3, h: studio.kind === "line-rule" ? 0 : 1.8,
        line: { color: studio.color?.slice(1) ?? colors.navy, width: studio.stroke ?? 2,
          ...(studio.kind === "connector" ? { endArrowType: "triangle" } : {}) },
        ...(studio.background ? { fill: { color: studio.background.slice(1) } } : {}) });
      if (studio.label || studio.caption) slide.addText([studio.label, studio.caption].filter(Boolean).join("\n"),
        { x: 2, y: 4.5, w: 9.3, h: 0.8, fontSize: 16, align: "center" });
    } else if (image) {
      // The picture already shows the widget's words and source; they are its alt text too.
      const scale = Math.min(box.w / image.width, (item.evidenceLinks?.length ? box.h : box.h + 0.6) / image.height);
      const w = image.width * scale;
      const h = image.height * scale;
      slide.addImage({
        data: image.dataUrl, x: box.x + (box.w - w) / 2, y: box.y, w, h,
        altText: item.description || item.title,
      });
    } else {
      const words = [item.description, item.citation ? m.source(item.citation) : ""].filter(Boolean);
      if (words.length)
        slide.addText(words.join("\n"), { x: 0.5, y: box.y, w: W - 1, h: 2, fontFace: FONT, fontSize: 16, color: colors.muted, valign: "top" });
    }
    const url = safeLink(studio?.url);
    const links = [...(item.evidenceLinks ?? []), ...(url ? [{ label: studio?.label || `Open ${studio?.kind}`, url }] : [])];
    if (links.length) {
      slide.addText(links.map(({ label, url }, index) => ({
        text: `${index ? "  ·  " : ""}${label}`,
        options: { hyperlink: { url, tooltip: label } },
      })), { x: box.x, y: 6.08, w: box.w, h: 0.65, fontSize: 10, color: colors.muted, fit: "shrink" });
    }
    if (item.description) slide.addNotes(item.description);
  }

  if (items.length === 0) {
    contents.addText(m.emptyReport, { x: 0.5, y: 1.5, w: W - 1, h: 0.6, fontFace: FONT, fontSize: 16, color: colors.muted });
  } else {
    const perColumn = items.length > 8 ? Math.ceil(items.length / 2) : items.length;
    const columns = [items.slice(0, perColumn), items.slice(perColumn)].filter((column) => column.length);
    columns.forEach((column, position) => {
      contents.addText(column.map((item, index) => {
        const ordinal = position * perColumn + index;
        return { text: `${ordinal + 1}.  ${item.title}`,
          options: { breakLine: index < column.length - 1, hyperlink: { slide: firstSlides[ordinal], tooltip: item.title } } };
      }), { x: 0.5 + position * ((W - 1) / 2), y: 1.4, w: (W - 1) / columns.length - 0.2, h: H - 2.3,
        fontFace: FONT, fontSize: 18, color: colors.heading, valign: "top", paraSpaceAfter: 10 });
    });
  }

  const out = await pptx.write({ outputType: "blob" });
  return out as Blob;
}
