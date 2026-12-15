import { useCallback, useMemo, useState } from "react";

import type { LayoutResult, PageOrientation } from "@/atlas/domain/layout";
import { buildExportDocument, exportFileName, type ExportFormat, type ExportItem } from "@/atlas/domain/report-export";
import type { WidgetModel } from "@/atlas/domain/widget";
import { LIVE, useLive } from "@/atlas/live/backend";
import { messages } from "@/atlas/platform/messages";
import { getExportEvidence } from "@/atlas/services/versions";
import { useRequestStore } from "@/atlas/state/request-store";

import { captureWidgets, rasterize, readBrandColors, saveBlob } from "./capture";

const m = messages.export;
const DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });

// Download as PDF, Word, PowerPoint (owner request 2026-12-10) or HTML (J1 step 8). The document structure is built
// once (domain/report-export) and feeds the printed PDF's cover and contents and both files. The
// PDF keeps its route (the API's export job when live, the browser's print otherwise); Word and
// PowerPoint are made in the browser from pictures of the print copy. The libraries load only when
// a file is asked for. Progress and the result are said politely (R-19).
export function useReportExport({
  widgets,
  allWidgets,
  layout,
  orientation,
  versionNumber,
  downloadPdf,
}: {
  /** The visible widgets only (R-11). */
  widgets: WidgetModel[];
  allWidgets: WidgetModel[];
  layout: LayoutResult;
  orientation: PageOrientation;
  versionNumber: number | null;
  downloadPdf: () => void;
}) {
  const request = useRequestStore((state) => state.fields);
  const versionId = useLive((state) => LIVE ? state.report?.current_version?.id : undefined);
  const [busy, setBusy] = useState<ExportFormat | null>(null);
  const [status, setStatus] = useState("");

  const doc = useMemo(
    () =>
      buildExportDocument({
        widgets,
        allWidgets,
        layout,
        request,
        versionNumber,
        date: DATE.format(new Date()),
        labels: m,
      }),
    [widgets, allWidgets, layout, request, versionNumber]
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
        const items = doc.pages.flatMap((page) => page.items);
        const ids = items.flatMap((item) => [item.id, ...(format !== "pptx" ? (item.children ?? []).map(({ id }) => id) : [])]);
        const charts = new Set(allWidgets.filter((widget) =>
          "api" in widget.content && widget.content.api.type === "chart" && widget.content.api.content
        ).map(({ id }) => id));
        for (const item of items) {
          if (item.children?.some(({ id }) => charts.has(id))) charts.add(item.id);
        }
        const [images, logo, evidence] = await Promise.all([
          captureWidgets(ids, charts),
          rasterize("/brand/entity-bank-troop-logo.svg", 192),
          versionId ? getExportEvidence(versionId) : Promise.resolve(null),
        ]);
        const addEvidence = (item: ExportItem): ExportItem => {
          const children = item.children?.map(addEvidence);
          const links = [...(evidence?.[item.id] ?? []), ...(children ?? []).flatMap((child) => child.evidenceLinks ?? [])];
          const evidenceLinks = [...new Map(links.map((link) => [link.url, link])).values()];
          return { ...item, children, evidenceLinks };
        };
        const illustrated = evidence ? {
          ...doc,
          pages: doc.pages.map((page) => ({
            ...page,
            items: page.items.map(addEvidence),
          })),
        } : doc;
        const colors = readBrandColors();
        const blob =
          format === "docx"
            ? await (await import("./docx")).buildDocx({ doc: illustrated, images, logo, colors, orientation })
            : format === "html"
              ? (await import("./html")).buildHtml({ doc: illustrated, images, logo, colors })
              : await (await import("./pptx")).buildPptx({ doc: illustrated, images, logo, colors });
        const name = exportFileName(doc.title, format);
        saveBlob(blob, name);
        setStatus(m.done(name));
      } catch {
        setStatus(m.failed(label));
      } finally {
        setBusy(null);
      }
    },
    [busy, doc, downloadPdf, orientation, versionId, allWidgets]
  );

  return { doc, busy, status, download };
}
