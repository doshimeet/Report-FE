// The Word file (owner request 2026-12-10, overrides R-36 "Export is PDF only"). The same structure
// as the PDF: a cover page, a contents page, then the report with a header (brand, report title)
// and a footer (sample note, "Page n of N") on every page after the cover. Each report page starts
// on a new Word page; each widget is its heading and its picture, which already shows the widget's
// words and source; they are its alt text too (R-01).
// The contents link to the headings. Word works out page numbers itself, so the contents list no
// numbers: they would not match Word's own flow of the text.

import type { PageOrientation as ReportOrientation } from "@/atlas/domain/layout";
import type { ExportDocument, ExportItem } from "@/atlas/domain/report-export";
import { safeLink, tableRows } from "@/atlas/domain/studio-widget";
import { messages } from "@/atlas/platform/messages";

import type { BrandColors, WidgetImage } from "./capture";

const m = messages.export;
const FONT = "Arial";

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
  orientation,
}: {
  doc: ExportDocument;
  images: Map<string, WidgetImage>;
  logo: string | null;
  colors: BrandColors;
  orientation: ReportOrientation;
}): Promise<Blob> {
  const d = await import("docx");
  const landscape = orientation === "landscape";
  // A4 with 2 cm margins; the text width in Word's 96-to-the-inch pixels.
  const margin = 1134;
  const textWidthPx = landscape ? 1000 : 642;
  const textHeightPx = landscape ? 560 : 900;
  const pageProps = {
    page: {
      size: { orientation: landscape ? d.PageOrientation.LANDSCAPE : d.PageOrientation.PORTRAIT },
      margin: { top: margin, bottom: margin, left: margin, right: margin, header: 567, footer: 567 },
    },
  };
  const rightTab = [{ type: d.TabStopType.RIGHT, position: d.TabStopPosition.MAX }];

  const header = new d.Header({
    children: [
      new d.Paragraph({
        tabStops: rightTab,
        border: { bottom: { style: d.BorderStyle.SINGLE, size: 12, color: colors.navy, space: 4 } },
        children: [
          new d.TextRun({ text: doc.brand, bold: true, color: colors.navy, size: 18 }),
          new d.TextRun({ text: `\t${doc.headerTitle}`, color: colors.muted, size: 18 }),
        ],
      }),
    ],
  });
  const footer = new d.Footer({
    children: [
      new d.Paragraph({
        tabStops: rightTab,
        border: { top: { style: d.BorderStyle.SINGLE, size: 4, color: colors.line, space: 4 } },
        children: [
          new d.TextRun({ text: doc.hasSample ? m.sampleFooter : "", color: colors.muted, size: 16 }),
          new d.TextRun({
            color: colors.muted,
            size: 16,
            bold: true,
            children: [`\t${m.page} `, d.PageNumber.CURRENT, " of ", d.PageNumber.TOTAL_PAGES],
          }),
        ],
      }),
    ],
  });

  // Cover: a navy band (one shaded table cell) with the brand, an accent rule, title and subtitle;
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
        height: { value: landscape ? 4300 : 7600, rule: d.HeightRule.ATLEAST },
        children: [
          new d.TableCell({
            shading: { type: d.ShadingType.CLEAR, color: "auto", fill: colors.navy },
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

  // The report: a new Word page per report page; each widget as heading, picture and words.
  let counter = 0;
  function widgetBlocks(item: ExportItem, startsPage = false, index?: number): (InstanceType<typeof d.Paragraph> | InstanceType<typeof d.Table>)[] {
      const image = images.get(item.id);
      const blocks: (InstanceType<typeof d.Paragraph> | InstanceType<typeof d.Table>)[] = [
        new d.Paragraph({
          heading: index === undefined ? d.HeadingLevel.HEADING_2 : d.HeadingLevel.HEADING_1,
          pageBreakBefore: startsPage,
          keepNext: true,
          children: [index === undefined ? new d.TextRun(item.title) : new d.Bookmark({ id: anchor(index), children: [new d.TextRun(item.title)] })],
        }),
      ];
      const studio = item.studio;
      const manual = studio?.kind === "manual-table" ? tableRows(studio.body) : [];
      const nativeWords = item.text ?? (studio?.kind === "value" || studio?.kind === "footnote" ? studio.body ?? "" : undefined);
      const appendText = (text: string) => {
        for (const line of text.split("\n")) blocks.push(new d.Paragraph({ children: [new d.TextRun(line)] }));
      };
      if (item.children?.length) {
        const children = studio?.kind === "view-switcher"
          ? [item.children.find((child) => child.id === studio.selection) ?? item.children[0]] : item.children;
        blocks.push(...children.flatMap((child) => widgetBlocks(child)));
      } else if (manual.length) {
        blocks.push(new d.Table({ width: { size: 100, type: d.WidthType.PERCENTAGE }, rows: manual.map((row, rowIndex) =>
          new d.TableRow({ tableHeader: rowIndex === 0, children: row.map((cell) => new d.TableCell({
            children: [new d.Paragraph({ children: [new d.TextRun({ text: cell, bold: rowIndex === 0 })] })],
          })) })) }));
      } else if (item.textBlocks) {
        for (const block of item.textBlocks) {
          block.text.split("\n").forEach((line, index) => blocks.push(new d.Paragraph({
            ...(block.type.startsWith("heading") ? { heading: block.type === "heading2" ? d.HeadingLevel.HEADING_3 : d.HeadingLevel.HEADING_2 } : {}),
            ...(block.type === "bullets" ? { bullet: { level: 0 } } : {}),
            children: [new d.TextRun({ text: block.type === "numbered" ? `${index + 1}. ${line}` : line, italics: block.type === "quote" })],
          })));
        }
      } else if (nativeWords !== undefined) {
        appendText(nativeWords);
        if (studio?.label) appendText(studio.label);
      } else if (image) {
        const scale = Math.min(1, textWidthPx / image.width, (textHeightPx * 0.62) / image.height);
        blocks.push(
          new d.Paragraph({
            spacing: { after: 240 },
            children: [
              new d.ImageRun({
                type: "png",
                data: bytes(image.dataUrl),
                transformation: { width: Math.round(image.width * scale), height: Math.round(image.height * scale) },
                altText: { name: item.title, title: item.title, description: item.description || item.title },
              }),
            ],
          })
        );
      } else {
        // No picture (the capture failed): the words stand in for it.
        for (const text of [item.description, item.citation ? m.source(item.citation) : ""].filter(Boolean))
          blocks.push(new d.Paragraph({ spacing: { after: 160 }, children: [new d.TextRun(text)] }));
      }
      if (studio) {
        const url = safeLink(studio.url);
        if (url) blocks.push(new d.Paragraph({ children: [new d.ExternalHyperlink({ link: url,
          children: [new d.TextRun({ text: studio.label || url, style: "Hyperlink" })] })] }));
        if (studio.caption) appendText(studio.caption);
        if (studio.credit) appendText(studio.credit);
        if (studio.body && (studio.kind === "video" || studio.kind === "audio")) appendText(studio.body);
      }
      for (const link of item.children?.length ? [] : item.evidenceLinks ?? []) {
        blocks.push(new d.Paragraph({
          children: [new d.ExternalHyperlink({
            link: link.url,
            children: [new d.TextRun({ text: m.source(link.label), style: "Hyperlink" })],
          })],
        }));
      }
      return blocks;
  }
  const body = doc.pages.flatMap((page) => page.items.flatMap((item, index) => widgetBlocks(item, index === 0, counter++)));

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
          run: { font: FONT, size: 32, bold: true, color: colors.heading },
          paragraph: { spacing: { before: 240, after: 160 } },
        },
      ],
    },
    sections: [
      { properties: pageProps, children: cover },
      {
        properties: pageProps,
        headers: { default: header },
        footers: { default: footer },
        children: [...contents, ...body],
      },
    ],
  });
  return d.Packer.toBlob(document);
}
