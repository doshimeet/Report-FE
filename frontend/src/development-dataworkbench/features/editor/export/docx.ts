// The Word file (owner request 2026-12-10, overrides R-36 "Export is PDF only"). The same structure as the PDF: a cover
// page, a contents page, then the report with the header and footer of the canvas.
// Owner request 2026-12-29: the format of the canvas is kept. A page has the size of a page of the canvas, so a widget
// has its own size and the widgets of a row stand side by side (in a table without lines). A text is real text, in the
// format its author chose, ready to edit. Any other widget is the picture of what the canvas shows, whose words are its
// alt text (R-01). Each report page starts on a new Word page. The contents link to the widgets. They list no numbers:
// a text that is edited in Word may move what follows it.

import { PAGE_HEADER_HEIGHT, PAGE_PADDING, ROW_GAP } from "@/development-dataworkbench/domain/layout";
import { edgeText, edgeZones, PAGE_MARK, PAGES_MARK, type EdgePlace } from "@/development-dataworkbench/domain/page-edges";
import { plainLetters, rowsOf, sourceText, type ExportDocument, type ExportItem, type ExportText } from "@/development-dataworkbench/domain/report-export";
import { messages } from "@/development-dataworkbench/platform/messages";

import type { BrandColors, WidgetImage } from "./capture";

const m = messages.export;
const FONT = "Arial";
const FAMILIES = { sans: FONT, serif: "Georgia", mono: "Courier New" } as const;
/** Word counts in twentieths of a point: 1 CSS pixel is 15 of them. */
const TWIPS = 15;
/** The size of letters in half points, from CSS pixels. */
const letters = (px: number) => Math.round(px * 1.5);

function bytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}

export async function buildDocx({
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
  const d = await import("docx");
  const { width, height } = doc.pageSize;
  const pageProps = {
    page: {
      size: {
        width: TWIPS * width,
        // Word needs a line after the last widget, and its letters are not of one height with the app's.
        height: TWIPS * (height + 56),
        orientation: d.PageOrientation.PORTRAIT,
      },
      margin: {
        top: TWIPS * (PAGE_PADDING + PAGE_HEADER_HEIGHT),
        bottom: TWIPS * PAGE_PADDING,
        left: TWIPS * PAGE_PADDING,
        right: TWIPS * PAGE_PADDING,
        header: TWIPS * (PAGE_PADDING / 2),
        footer: TWIPS * 10,
      },
    },
  };
  // The header and footer as the canvas has them. Each text stands in its part of the width with a tab stop of its
  // own, and Word counts the pages itself.
  const inner = TWIPS * (width - 2 * PAGE_PADDING);
  const stops = { center: d.TabStopType.CENTER, end: d.TabStopType.RIGHT, start: d.TabStopType.LEFT, justify: d.TabStopType.LEFT };
  const edge = (place: EdgePlace, border: ConstructorParameters<typeof d.Paragraph>[0]) => {
    const zones = edgeZones(place, doc.edges);
    const at = zones.map(({ edge: { style }, from, to }) =>
      Math.round(inner * (style.align === "center" ? (from + to) / 2 : style.align === "end" ? to : from))
    );
    return new d.Paragraph({
      ...(typeof border === "object" ? border : {}),
      tabStops: zones.flatMap(({ edge: { style } }, i) => (at[i] > 0 ? [{ type: stops[style.align], position: at[i] }] : [])),
      children: zones.map(({ edge: one }, i) => {
        const { style } = one;
        const words = plainLetters(edgeText(one)).split(/(\{pages?\})/);
        return new d.TextRun({
          font: FAMILIES[style.family],
          size: letters(style.size),
          bold: style.bold,
          italics: style.italic,
          color: colors[style.color],
          children: [
            ...(at[i] > 0 ? ["\t"] : []),
            ...words.map((word) => (word === PAGE_MARK ? d.PageNumber.CURRENT : word === PAGES_MARK ? d.PageNumber.TOTAL_PAGES : word)),
          ],
        });
      }),
    });
  };
  const header = new d.Header({
    children: [edge("header", { border: { bottom: { style: d.BorderStyle.SINGLE, size: 12, color: colors.navy, space: 4 } } })],
  });
  const footer = new d.Footer({
    children: [edge("footer", { border: { top: { style: d.BorderStyle.SINGLE, size: 4, color: colors.line, space: 4 } } })],
  });

  // Cover: a blue band (one shaded table cell) with the brand, an accent rule, title and subtitle;
  // then the facts and the sample note. No header or footer on it.
  const white = "FFFFFF";
  const bandChildren = [
    new d.Paragraph({
      spacing: { after: 1200 },
      children: [
        ...(logo
          ? [
              new d.ImageRun({
                type: "png",
                data: bytes(logo),
                transformation: { width: 48, height: 48 },
                altText: { name: "logo", title: doc.brand, description: doc.brand },
              }),
              new d.TextRun({ text: "   " }),
            ]
          : []),
        new d.TextRun({ text: doc.brand, bold: true, color: white, size: 28 }),
      ],
    }),
    new d.Paragraph({
      border: { top: { style: d.BorderStyle.SINGLE, size: 36, color: colors.splash, space: 1 } },
      indent: { right: 7000 },
      spacing: { after: 240 },
      children: [],
    }),
    new d.Paragraph({
      spacing: { after: 240 },
      children: [new d.TextRun({ text: doc.title, bold: true, color: white, size: 60 })],
    }),
    ...(doc.subtitle
      ? [new d.Paragraph({ children: [new d.TextRun({ text: doc.subtitle, color: "DDE6EE", size: 30 })] })]
      : []),
  ];
  const noBorder = { style: d.BorderStyle.NONE, size: 0, color: white };
  const noBorders = { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder };
  const band = new d.Table({
    width: { size: 100, type: d.WidthType.PERCENTAGE },
    borders: { ...noBorders, insideHorizontal: noBorder, insideVertical: noBorder },
    rows: [
      new d.TableRow({
        height: { value: Math.round(TWIPS * height * 0.5), rule: d.HeightRule.ATLEAST },
        children: [
          new d.TableCell({
            shading: { type: d.ShadingType.CLEAR, color: "auto", fill: colors.cover },
            margins: { top: 600, bottom: 600, left: 600, right: 600 },
            verticalAlign: d.VerticalAlign.BOTTOM,
            children: bandChildren,
          }),
        ],
      }),
    ],
  });
  const facts = doc.facts.flatMap((fact) => [
    new d.Paragraph({
      spacing: { before: 280 },
      children: [new d.TextRun({ text: fact.label.toUpperCase(), color: colors.muted, size: 18, bold: true })],
    }),
    new d.Paragraph({ children: [new d.TextRun({ text: fact.value, color: colors.heading, size: 28, bold: true })] }),
  ]);
  const cover = [
    band,
    ...facts,
    ...(doc.hasSample
      ? [
          new d.Paragraph({
            spacing: { before: 480 },
            children: [new d.TextRun({ text: m.sampleNote, color: colors.muted, size: 20, italics: true })],
          }),
        ]
      : []),
  ];

  // Contents: each widget title, numbered, linked to its heading.
  const items = doc.pages.flatMap((page) => page.items);
  const anchor = (index: number) => `w_${index + 1}`;
  const contents = [
    new d.Paragraph({ heading: d.HeadingLevel.TITLE, children: [new d.TextRun(m.contents)] }),
    ...(items.length === 0
      ? [new d.Paragraph({ children: [new d.TextRun({ text: m.emptyReport, color: colors.muted })] })]
      : items.map(
          (item, index) =>
            new d.Paragraph({
              spacing: { after: 120 },
              children: [
                new d.TextRun({ text: `${index + 1}.  `, color: colors.muted }),
                new d.InternalHyperlink({
                  anchor: anchor(index),
                  children: [new d.TextRun({ text: item.title, color: colors.heading, underline: {} })],
                }),
              ],
            })
        )),
  ];

  // The words of a text, a paragraph each, in the format of the canvas.
  const textBlocks = ({ blocks, style }: ExportText) => {
    const alignment = { start: d.AlignmentType.START, center: d.AlignmentType.CENTER, end: d.AlignmentType.END, justify: d.AlignmentType.JUSTIFIED }[style.align];
    let number = 0;
    return blocks.map(({ type, text }) => {
      number = type === "number" ? number + 1 : 0;
      const heading = type === "heading";
      // Word would count on from the list before this one, so the mark is written out.
      const mark = type === "bullet" ? "•\t" : number > 0 ? `${number}.\t` : "";
      const run = {
        font: FAMILIES[style.family], size: letters(style.size + (heading ? 2 : 0)), bold: style.bold || heading, italics: style.italic, color: colors[style.color],
      };
      const lines = `${mark}${text}`.split("\n");
      return new d.Paragraph({
        alignment,
        spacing: { after: 60, line: 300 },
        ...(mark ? { indent: { left: 360, hanging: 360 }, tabStops: [{ type: d.TabStopType.LEFT, position: 360 }] } : {}),
        children: lines.map((line, at) => new d.TextRun({ ...run, text: line, ...(at > 0 ? { break: 1 } : {}) })),
      });
    });
  };
  const place = new Map(items.map((item, index) => [item.id, anchor(index)]));
  const widget = (item: ExportItem) => {
    const id = place.get(item.id) ?? item.id;
    const image = images.get(item.id);
    const source = () =>
      new d.Paragraph({ spacing: { before: 60 }, children: [new d.TextRun({ text: sourceText(item.citation, m.source), size: letters(12), color: colors.muted })] });
    if (item.text) {
      const { heading } = item.text;
      return [
        heading
          ? new d.Paragraph({ heading: d.HeadingLevel.HEADING_1, keepNext: true, children: [new d.Bookmark({ id, children: [new d.TextRun(heading)] })] })
          : new d.Paragraph({ spacing: { line: 20, lineRule: d.LineRuleType.EXACT }, children: [new d.Bookmark({ id, children: [] })] }),
        ...textBlocks(item.text),
        ...(item.citation ? [source()] : []),
      ];
    }
    if (image)
      return [
        new d.Paragraph({
          children: [
            new d.Bookmark({
              id,
              children: [
                new d.ImageRun({
                  type: "png",
                  data: bytes(image.dataUrl),
                  transformation: { width: image.width, height: image.height },
                  altText: { name: item.title, title: item.title, description: [item.title, item.description, item.citation].filter(Boolean).join(". ") },
                }),
              ],
            }),
          ],
        }),
      ];
    // No picture (the capture failed): the words stand in for it.
    return [
      new d.Paragraph({ children: [new d.Bookmark({ id, children: [new d.TextRun({ text: item.title, bold: true })] })] }),
      ...(item.description ? [new d.Paragraph({ children: [new d.TextRun(item.description)] })] : []),
      ...(item.citation ? [source()] : []),
    ];
  };
  const gap = () => new d.Paragraph({ spacing: { line: TWIPS * ROW_GAP, lineRule: d.LineRuleType.EXACT }, children: [] });
  const row = (cells: ExportItem[]) => {
    if (cells.length === 1 && !cells[0].text) return widget(cells[0]);
    // A cell for each widget, and one for the space after it.
    const columns = cells.flatMap(({ box }, at) => {
      const next = cells[at + 1];
      return next ? [box.width, next.box.x - box.x - box.width] : [box.width];
    });
    return [
      new d.Table({
        layout: d.TableLayoutType.FIXED,
        width: { size: TWIPS * columns.reduce((sum, one) => sum + one, 0), type: d.WidthType.DXA },
        columnWidths: columns.map((one) => TWIPS * one),
        borders: { ...noBorders, insideHorizontal: noBorder, insideVertical: noBorder },
        rows: [
          new d.TableRow({
            children: columns.map(
              (one, at) =>
                new d.TableCell({
                  width: { size: TWIPS * one, type: d.WidthType.DXA },
                  margins: { top: 0, bottom: 0, left: 0, right: 0 },
                  children: at % 2 === 0 ? widget(cells[at / 2]) : [new d.Paragraph({ children: [] })],
                })
            ),
          }),
        ],
      }),
    ];
  };
  const body = doc.pages.filter((page) => page.items.length > 0).map((page) => rowsOf(page.items).flatMap((cells) => [...row(cells), gap()]));

  const document = new d.Document({
    title: doc.title,
    creator: doc.brand,
    styles: {
      default: { document: { run: { font: FONT, size: 22 } } },
      paragraphStyles: [
        {
          id: "Title",
          name: "Title",
          basedOn: "Normal",
          next: "Normal",
          run: { font: FONT, size: 48, bold: true, color: colors.heading },
          paragraph: { spacing: { after: 360 } },
        },
        {
          id: "Heading1",
          name: "Heading 1",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { font: FONT, size: letters(24), bold: true, color: colors.heading },
          paragraph: { spacing: { after: 80 } },
        },
      ],
    },
    sections: [
      { properties: pageProps, children: cover },
      {
        properties: pageProps,
        headers: { default: header },
        footers: { default: footer },
        children: contents,
      },
      ...body.map((children) => ({ properties: pageProps, headers: { default: header }, footers: { default: footer }, children })),
    ],
  });
  return d.Packer.toBlob(document);
}
