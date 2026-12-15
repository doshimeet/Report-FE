// The PowerPoint file (owner request 2026-12-10, overrides R-36 "Export is PDF only"). Owner request
// 2026-12-13: the layout is kept. Every slide is one page of the PDF, of the page's own shape (not
// 16:9): the cover, the contents (each line links to its slide), then each report page with its
// header and footer and every widget, as a picture, at the place and size the PDF draws it. Slide n
// is page n, so the numbers agree with the PDF. Widgets carry alt text and speaker notes (R-01).
//
// Positions are given in page units (the print copy's CSS pixels) and scaled to inches; the sizes
// copy PrintChrome (PROPOSED, R-35).

import { PAGE_HEADER_HEIGHT, PAGE_PADDING } from "@/development-dataworkbench/domain/layout";
import type { ExportDocument, ExportItem } from "@/development-dataworkbench/domain/report-export";
import { messages } from "@/development-dataworkbench/platform/messages";

import type { BrandColors, WidgetImage } from "./capture";

const m = messages.export;
const FONT = "Arial";
/** Slide width in inches: a landscape page then matches PowerPoint's wide slide. */
const SLIDE_WIDTH = 13.333;
const WHITE = "FFFFFF";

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
  const page = doc.pageSize;
  const scale = SLIDE_WIDTH / page.width;
  /** Page units to inches. */
  const u = (n: number) => n * scale;
  /** A CSS pixel font size to points at this scale. */
  const pt = (px: number) => Math.round(px * scale * 72 * 10) / 10;
  pptx.defineLayout({ name: "DATAWORKBENCH_PAGE", width: SLIDE_WIDTH, height: u(page.height) });
  pptx.layout = "DATAWORKBENCH_PAGE";
  pptx.title = doc.title;
  pptx.company = doc.brand;
  pptx.theme = { headFontFace: FONT, bodyFontFace: FONT };
  const text = { fontFace: FONT, margin: 0 } as const;

  type Slide = ReturnType<typeof pptx.addSlide>;

  // Header: brand left, report title right, a navy rule under them (PrintHeader).
  const header = (slide: Slide) => {
    const y = PAGE_PADDING / 2;
    const w = page.width - 2 * PAGE_PADDING;
    slide.addText(doc.brand, {
      ...text, x: u(PAGE_PADDING), y: u(y), w: u(w * 0.4), h: u(PAGE_HEADER_HEIGHT),
      fontSize: pt(14), bold: true, color: colors.navy, valign: "middle",
    });
    slide.addText(doc.headerTitle, {
      ...text, x: u(PAGE_PADDING + w * 0.4), y: u(y), w: u(w * 0.6), h: u(PAGE_HEADER_HEIGHT),
      fontSize: pt(14), color: colors.muted, align: "right", valign: "middle",
    });
    slide.addShape(pptx.ShapeType.line, {
      x: u(PAGE_PADDING), y: u(y + PAGE_HEADER_HEIGHT), w: u(w), h: 0,
      line: { color: colors.navy, width: 1.5 },
    });
  };

  // Footer: the sample note left, "Page n of N" right, a hairline over them (PrintFooter).
  const footer = (slide: Slide, number: number) => {
    const h = PAGE_PADDING - 8;
    const y = page.height - 6 - h;
    const w = page.width - 2 * PAGE_PADDING;
    slide.addShape(pptx.ShapeType.line, {
      x: u(PAGE_PADDING), y: u(y), w: u(w), h: 0, line: { color: colors.line, width: 0.75 },
    });
    if (doc.hasSample)
      slide.addText(m.sampleFooter, {
        ...text, x: u(PAGE_PADDING), y: u(y), w: u(w / 2), h: u(h), fontSize: pt(12), color: colors.muted, valign: "middle",
      });
    slide.addText(m.pageOf(number, doc.totalPages), {
      ...text, x: u(PAGE_PADDING + w / 2), y: u(y), w: u(w / 2), h: u(h),
      fontSize: pt(12), bold: true, color: colors.muted, align: "right", valign: "middle",
    });
  };

  // Cover (PrintCover): a blue band over the top 58% with the brand at its top and the accent,
  // title and subtitle at its foot; the facts in two columns below; the sample note at the bottom.
  const cover = pptx.addSlide();
  cover.background = { color: WHITE };
  const band = page.height * 0.58;
  const pad = 64;
  cover.addShape(pptx.ShapeType.rect, {
    x: 0, y: 0, w: SLIDE_WIDTH, h: u(band), fill: { color: colors.cover }, line: { color: colors.cover },
  });
  if (logo) cover.addImage({ data: logo, x: u(pad), y: u(pad), w: u(56), h: u(56), altText: doc.brand });
  cover.addText(doc.brand, {
    ...text, x: u(logo ? pad + 72 : pad), y: u(pad), w: u(page.width / 2), h: u(56),
    fontSize: pt(20), bold: true, color: WHITE, valign: "middle",
  });
  const subtitleH = doc.subtitle ? 36 : 0;
  const subtitleY = band - pad - subtitleH;
  const titleH = 112;
  const titleY = subtitleY - (doc.subtitle ? 20 : 0) - titleH;
  cover.addShape(pptx.ShapeType.rect, {
    x: u(pad), y: u(titleY - 26), w: u(96), h: u(6), fill: { color: colors.splash }, line: { color: colors.splash },
  });
  cover.addText(doc.title, {
    ...text, x: u(pad), y: u(titleY), w: u(page.width - 2 * pad), h: u(titleH),
    fontSize: pt(48), bold: true, color: WHITE, valign: "bottom", fit: "shrink",
  });
  if (doc.subtitle)
    cover.addText(doc.subtitle, {
      ...text, x: u(pad), y: u(subtitleY), w: u(page.width - 2 * pad), h: u(subtitleH),
      fontSize: pt(24), color: "E6EEF6", valign: "top",
    });
  const colWidth = (page.width - 2 * pad - 40) / 2;
  doc.facts.forEach((fact, i) => {
    const x = pad + (i % 2) * (colWidth + 40);
    const y = band + pad + Math.floor(i / 2) * 76;
    cover.addText(
      [
        { text: fact.label.toUpperCase(), options: { fontSize: pt(14), bold: true, color: colors.muted, charSpacing: 1, breakLine: true } },
        { text: fact.value, options: { fontSize: pt(20), bold: true, color: colors.heading } },
      ],
      { ...text, x: u(x), y: u(y), w: u(colWidth), h: u(60), valign: "top", paraSpaceAfter: 2 }
    );
  });
  if (doc.hasSample)
    cover.addText(m.sampleNote, {
      ...text, x: u(pad), y: u(page.height - pad - 24), w: u(page.width - 2 * pad), h: u(24),
      fontSize: pt(16), color: colors.muted,
    });
  cover.addNotes(`${m.titleSlideNote}.`);

  // Contents (PrintContents): every widget title with its page number, which links to that slide.
  // Two columns when one would run off the page.
  const items = doc.pages.flatMap((p) => p.items.map((item) => ({ item, number: p.number })));
  const contents = pptx.addSlide();
  header(contents);
  const top = PAGE_PADDING + PAGE_HEADER_HEIGHT + 24;
  contents.addText(m.contents, {
    ...text, x: u(pad), y: u(top), w: u(page.width - 2 * pad), h: u(48), fontSize: pt(36), bold: true, color: colors.heading,
  });
  if (items.length === 0) {
    contents.addText(m.emptyReport, {
      ...text, x: u(pad), y: u(top + 80), w: u(page.width - 2 * pad), h: u(32), fontSize: pt(18), color: colors.muted,
    });
  } else {
    const line = 36;
    const listTop = top + 80;
    const perColumn = Math.max(1, Math.floor((page.height - listTop - PAGE_PADDING * 2) / line));
    const columns = Math.min(2, Math.ceil(items.length / perColumn));
    const columnW = (page.width - 2 * pad - (columns - 1) * 40) / columns;
    items.slice(0, perColumn * 2).forEach(({ item, number }, i) => {
      const x = pad + Math.floor(i / perColumn) * (columnW + 40);
      const y = listTop + (i % perColumn) * line;
      contents.addText(item.title, {
        ...text, x: u(x), y: u(y), w: u(columnW - 48), h: u(line), fontSize: pt(18), color: colors.heading, valign: "middle",
        hyperlink: { slide: number, tooltip: item.title },
      });
      contents.addText(String(number), {
        ...text, x: u(x + columnW - 48), y: u(y), w: u(48), h: u(line), fontSize: pt(18), bold: true,
        color: colors.heading, align: "right", valign: "middle",
      });
    });
  }
  footer(contents, 2);

  // The report pages: each widget's picture at its place on the page.
  const place = (slide: Slide, item: ExportItem) => {
    const { x, y, width, height } = item.box;
    const image = images.get(item.id);
    if (image) {
      slide.addImage({
        data: image.dataUrl, x: u(x), y: u(y), w: u(width), h: u(height),
        altText: [item.title, item.description].filter(Boolean).join(". "),
      });
      return;
    }
    // No picture: the widget's words in its box, so the place stays filled.
    const words = [item.description, item.citation ? m.source(item.citation) : ""].filter(Boolean);
    slide.addText(
      [
        { text: item.title, options: { bold: true, fontSize: pt(16), color: colors.heading, breakLine: words.length > 0 } },
        ...words.map((w, i) => ({ text: w, options: { fontSize: pt(13), color: colors.muted, breakLine: i < words.length - 1 } })),
      ],
      { ...text, x: u(x), y: u(y), w: u(width), h: u(height), valign: "top", margin: 8, line: { color: colors.line, width: 0.75 } }
    );
  };
  for (const report of doc.pages) {
    const slide = pptx.addSlide();
    header(slide);
    if (report.items.length === 0)
      slide.addText(m.emptyReport, {
        ...text, x: 0, y: 0, w: SLIDE_WIDTH, h: u(page.height), fontSize: pt(18), color: colors.muted, align: "center", valign: "middle",
      });
    report.items.forEach((item) => place(slide, item));
    footer(slide, report.number);
    const notes = report.items.map((item) => [item.title, item.description].filter(Boolean).join(": ")).join("\n");
    if (notes) slide.addNotes(notes);
  }

  const out = await pptx.write({ outputType: "blob" });
  return out as Blob;
}
