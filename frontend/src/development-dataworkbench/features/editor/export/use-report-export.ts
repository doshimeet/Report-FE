import { useCallback, useMemo, useState } from "react";

import type { LayoutResult, PageOrientation } from "@/development-dataworkbench/domain/layout";
import { buildExportDocument, exportFileName, type ExportFormat } from "@/development-dataworkbench/domain/report-export";
import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import { sectionOf } from "@/development-dataworkbench/domain/report-sections";
import { useLive } from "@/development-dataworkbench/live/backend";
import { wordsOf } from "@/development-dataworkbench/live/text-content";
import { messages } from "@/development-dataworkbench/platform/messages";
import { useRequestStore } from "@/development-dataworkbench/state/request-store";

import { captureWidgets, rasterize, readBrandColors, saveBlob } from "./capture";

const m = messages.export;
const DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** The paragraphs of a section, as they are read. */
function wordsOfSection(widget: WidgetModel): string[] {
  const content = "api" in widget.content ? widget.content.api.content : null;
  return content && "blocks" in content ? wordsOf(content).split(/\n+/).map((line) => line.trim()).filter(Boolean) : [];
}

// Download as PDF, Word, PowerPoint (owner request 2026-12-10) or HTML (J1 step 8). The document structure is built
// once (domain/report-export) and feeds the printed PDF's cover and contents and both files. The
// PDF keeps its route (the API's export job when live, the browser's print otherwise); Word and
// PowerPoint are made in the browser from pictures of the print copy. The libraries load only when
// a file is asked for. Progress and the result are said politely (R-19).
export function useReportExport({
  widgets,
  layout,
  orientation,
  versionNumber,
  downloadPdf,
}: {
  /** The visible widgets only (R-11). */
  widgets: WidgetModel[];
  layout: LayoutResult;
  orientation: PageOrientation;
  versionNumber: number | null;
  downloadPdf: () => void;
}) {
  const request = useRequestStore((state) => state.fields);
  const pages = useLive((state) => state.report?.pages);
  const [busy, setBusy] = useState<ExportFormat | null>(null);
  const [status, setStatus] = useState("");

  const doc = useMemo(() => {
    // Only a report with sections names its parts.
    const sections = new Set(widgets.filter(sectionOf).map(({ id }) => id));
    const titles = new Map(sections.size > 0 ? (pages ?? []).flatMap((page) => page.widgets.map(({ id }) => [id, page.title] as const)) : []);
    return buildExportDocument({
        widgets,
        layout,
        request,
        versionNumber,
        date: DATE.format(new Date()),
        labels: m,
        headingOf: (id) => (sections.has(id) ? undefined : titles.get(id)),
        paragraphsOf: (widget) => (sections.has(widget.id) ? wordsOfSection(widget) : undefined),
      });
  }, [widgets, layout, request, versionNumber, pages]
  );

  const download = useCallback(
    async (format: ExportFormat) => {
      if (format === "pdf") {
        downloadPdf();
        return;
      }
      if (busy) return;
      const label = m.formats[format].label;
      setBusy(format);
      setStatus(m.working(label));
      try {
        const ids = doc.pages.flatMap((page) => page.items.map((item) => item.id));
        const [images, logo] = await Promise.all([
          captureWidgets(ids),
          rasterize("/brand/world-bank-globe.png", 192),
        ]);
        const colors = readBrandColors();
        const blob =
          format === "docx"
            ? await (await import("./docx")).buildDocx({ doc, images, logo, colors, orientation })
            : format === "html"
              ? (await import("./html")).buildHtml({ doc, images, logo, colors })
              : await (await import("./pptx")).buildPptx({ doc, images, logo, colors });
        const name = exportFileName(doc.title, format);
        saveBlob(blob, name);
        setStatus(m.done(name));
      } catch {
        setStatus(m.failed(label));
      } finally {
        setBusy(null);
      }
    },
    [busy, doc, orientation, downloadPdf]
  );

  return { doc, busy, status, download };
}
