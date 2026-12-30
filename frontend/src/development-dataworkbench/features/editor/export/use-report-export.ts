import { useCallback, useMemo, useState } from "react";

import type { LayoutResult } from "@/development-dataworkbench/domain/layout";
import type { PageEdges } from "@/development-dataworkbench/domain/page-edges";
import { buildExportDocument, exportFileName, plainLetters, type ExportFormat, type ExportText } from "@/development-dataworkbench/domain/report-export";
import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import { sectionOf } from "@/development-dataworkbench/domain/report-sections";
import { useLive } from "@/development-dataworkbench/live/backend";
import { textOf as wordsIn } from "@/development-dataworkbench/live/text";
import { textStyleOf } from "@/development-dataworkbench/live/text-content";
import { messages } from "@/development-dataworkbench/platform/messages";
import { getVersion, type ClaimEvidence } from "@/development-dataworkbench/services";
import { useRequestStore } from "@/development-dataworkbench/state/request-store";

import { captureWidgets, rasterize, readBrandColors, saveBlob } from "./capture";

const m = messages.export;
const DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** The claims behind the numbers of a version, for the last pages of the PDF. Null when they cannot be read. */
async function evidenceOf(version: string | null): Promise<ClaimEvidence[] | null> {
  if (!version) return [];
  try {
    return (await getVersion(version)).claims;
  } catch {
    return null;
  }
}

/** The words of a text widget in the format of the canvas. Undefined for any other widget. */
function textOf(widget: WidgetModel): ExportText | undefined {
  const api = "api" in widget.content ? widget.content.api : null;
  if (api?.type !== "narrative" || !api.content || !("blocks" in api.content)) return undefined;
  const { content } = api;
  return {
    ...(sectionOf(widget) ? { heading: widget.title } : {}),
    blocks: content.blocks.map(({ type, children }) => ({ type, text: plainLetters(wordsIn(children)) })).filter(({ text }) => text.trim() !== ""),
    style: textStyleOf(widget, content),
  };
}

// Download as PDF, Word, PowerPoint (owner request 2026-12-10) or HTML (J1 step 8). The document structure is built
// once (domain/report-export) and feeds the printed PDF's cover and contents and both files. The
// report looks the same in all of them (owner request 2026-12-29): each is made in the browser from the print copy of
// the canvas. The PDF was drawn by the API before, with its own layout and charts. The libraries load only when
// a file is asked for. Progress and the result are said politely (R-19).
export function useReportExport({
  widgets,
  layout,
  versionNumber,
  edges,
}: {
  /** The visible widgets only (R-11). */
  widgets: WidgetModel[];
  layout: LayoutResult;
  versionNumber: number | null;
  /** What the author chose for the header and footer. */
  edges: PageEdges;
}) {
  const request = useRequestStore((state) => state.fields);
  const version = useLive((state) => state.report?.current_version?.id ?? null);
  const [busy, setBusy] = useState<ExportFormat | null>(null);
  const [status, setStatus] = useState("");

  const doc = useMemo(
    () => buildExportDocument({ widgets, layout, request, versionNumber, date: DATE.format(new Date()), labels: m, textOf, edges }),
    [widgets, layout, request, versionNumber, edges]
  );

  const download = useCallback(
    async (format: ExportFormat) => {
      if (busy) return;
      const label = m.formats[format].label;
      setBusy(format);
      setStatus(m.working(label));
      try {
        const name = exportFileName(doc.title, format);
        if (format === "pdf") {
          const [{ buildPdf }, evidence] = await Promise.all([import("./pdf"), evidenceOf(version)]);
          saveBlob(await buildPdf({ doc, evidence: evidence ?? [] }), name);
          setStatus(evidence ? m.done(name) : m.doneWithoutEvidence(name));
          return;
        }
        const ids = doc.pages.flatMap((page) => page.items.map((item) => item.id));
        const [images, logo] = await Promise.all([
          captureWidgets(ids),
          rasterize("/brand/world-bank-globe.png", 192),
        ]);
        const colors = readBrandColors();
        const blob =
          format === "docx"
            ? await (await import("./docx")).buildDocx({ doc, images, logo, colors })
            : format === "html"
              ? (await import("./html")).buildHtml({ doc, images, logo, colors })
              : await (await import("./pptx")).buildPptx({ doc, images, logo, colors });
        saveBlob(blob, name);
        setStatus(m.done(name));
      } catch {
        setStatus(m.failed(label));
      } finally {
        setBusy(null);
      }
    },
    [busy, doc, version]
  );

  return { doc, busy, status, download };
}
