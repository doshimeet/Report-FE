import { useEffect, useMemo } from "react";
import { create } from "zustand";

import type { LayoutResult } from "@/development-dataworkbench/domain/layout";
import { samePaths, settlePaths, type PagePaths } from "@/development-dataworkbench/domain/page-paths";
import { samePlaces, settlePlaces, type Places, type SettledPlaces } from "@/development-dataworkbench/domain/place-ids";
import { sectionsByPage } from "@/development-dataworkbench/domain/ui-tree";
import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import { reasonOf, useLive } from "@/development-dataworkbench/live/backend";
import { messages } from "@/development-dataworkbench/platform/messages";
import { ApiError } from "@/development-dataworkbench/services/errors";
import { putPlaces } from "@/development-dataworkbench/services/reports";
import { useRequestStore } from "@/development-dataworkbench/state/request-store";

/** Where the widgets of the open report were, and the addresses of its pages, in this session. */
const useHeld = create<{ reportId: string; places: Places; paths: PagePaths }>(() => ({ reportId: "", places: {}, paths: {} }));
/** The IDs settle once the canvas has been still this long, so a widget on its way across a page takes none with it. */
const STILL_MS = 1000;
const NO_PLACES: Places = {};
const NO_PATHS: PagePaths = {};
/** The API is not updated yet and has no such call, so it is not asked again. */
let unknownCall = false;
export const isUnknown = (error: unknown) => error instanceof ApiError && (error.status === 404 || error.status === 405);

/** A blank page has nothing to keep its ID with, so its ID and its address last until it holds a widget. */
export const isKept = (pageId: string) => !pageId.startsWith("pag_blank_");

const keptPaths = (paths: PagePaths): PagePaths => Object.fromEntries(Object.entries(paths).filter(([id]) => isKept(id)));

export interface CanvasPlaces {
  pages: SettledPlaces["pages"];
  paths: PagePaths;
  /** Gives a page another address. Resolves to what went wrong, or null. */
  setPath: (pageId: string, path: string) => Promise<string | null>;
}

/**
 * The IDs of the pages and the sections of the canvas (place-ids.ts) and the addresses of the pages (page-paths.ts),
 * kept with the report on the API. The IDs are no edit of the person, so a call that fails says nothing: until the
 * API holds them, they come from the widgets, and the next change sends them again.
 */
export function usePlaces(widgets: WidgetModel[], layout: LayoutResult): CanvasPlaces {
  const report = useLive((state) => state.report);
  const requestId = useRequestStore((state) => state.reportId);
  const reportId = report?.id ?? requestId;
  const session = useHeld((state) => (state.reportId === reportId ? state : null));
  const held = session?.places ?? report?.places ?? NO_PLACES;
  const heldPaths = session?.paths ?? report?.page_paths ?? NO_PATHS;
  const { pages, places } = useMemo(() => settlePlaces(sectionsByPage(widgets, layout), held), [widgets, layout, held]);
  const paths = useMemo(() => {
    const titles = new Map(widgets.map((widget) => [widget.id, widget.title]));
    const first = new Map<string, string>();
    for (const page of layout.pages) {
      const id = pages[page.index]?.id;
      if (id) first.set(id, page.widgetIds.map((one) => titles.get(one) ?? "").find((title) => title.trim() !== "") ?? "");
    }
    return settlePaths(pages.map(({ id }) => ({ id, title: first.get(id) ?? "" })), heldPaths);
  }, [widgets, layout, pages, heldPaths]);

  // Only the pages of the report count: the other views put the same widgets on one page.
  const isReport = layout.mode === "multi";
  useEffect(() => {
    if (!isReport || Object.keys(places).length === 0) return;
    const timer = setTimeout(() => {
      // While the report is planned and written its titles still change, so no address is kept yet.
      const own = !report || report.status === "draft" ? keptPaths(paths) : NO_PATHS;
      if (!samePlaces(places, held) || !samePaths(own, heldPaths)) {
        useHeld.setState({ reportId, places: { ...held, ...places }, paths: { ...heldPaths, ...own } });
      }
      if (unknownCall || !report || (report.status !== "outline" && report.status !== "draft")) return;
      // While another report opens, the canvas can still show the widgets of the one before.
      const known = new Set(report.pages.flatMap((page) => page.widgets.map((widget) => widget.id)));
      if (!Object.keys(places).every((id) => known.has(id))) return;
      if (samePlaces(places, report.places ?? NO_PLACES) && samePaths(own, report.page_paths ?? NO_PATHS)) return;
      const input = { places, ...(report.status === "draft" ? { page_paths: own } : {}) };
      putPlaces(report.id, input).then(
        () => {
          const now = useLive.getState().report;
          if (now?.id === report.id) useLive.setState({ report: { ...now, ...input } });
        },
        (error: unknown) => {
          unknownCall = isUnknown(error);
        }
      );
    }, STILL_MS);
    return () => clearTimeout(timer);
  }, [isReport, places, paths, held, heldPaths, report, reportId]);

  const setPath = async (pageId: string, path: string): Promise<string | null> => {
    const next = { ...keptPaths(paths), [pageId]: path };
    if (report) {
      try {
        await putPlaces(report.id, { places, page_paths: next });
      } catch (error) {
        return isUnknown(error) ? messages.appSettings.notSupported : reasonOf(error);
      }
      const now = useLive.getState().report;
      if (now?.id === report.id) useLive.setState({ report: { ...now, places, page_paths: next } });
    }
    useHeld.setState({ reportId, places: { ...held, ...places }, paths: { ...heldPaths, ...next } });
    return null;
  };

  return { pages, paths, setPath };
}
