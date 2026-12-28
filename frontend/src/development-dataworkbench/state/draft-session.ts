// Keeps the unfinished reports over a refresh (owner request 2026-12-12). UI-only, in this tab's
// session storage, like the finalised versions: a snapshot of each report, its request and its
// finished generation, read once when the app opens and written shortly after a change. The stores
// know nothing about it, so it can be removed when the server keeps drafts. Off with the API on,
// where the server's report is loaded instead.

import { useEffect } from "react";

import { asType } from "@/development-dataworkbench/domain/as-type";
import { PAGE_ARRANGEMENT_IDS } from "@/development-dataworkbench/domain/page-layout";
import { LIVE } from "@/development-dataworkbench/live/mode";
import { useDraftStore } from "@/development-dataworkbench/state/draft-store";
import { useGenerationStore } from "@/development-dataworkbench/state/generation-store";
import { applySnapshot, isSnapshot, takeSnapshot, useReportsStore } from "@/development-dataworkbench/state/reports-store";
import { useRequestStore } from "@/development-dataworkbench/state/request-store";
import { useViewStore } from "@/development-dataworkbench/state/view-store";

const KEY = "atlas.draft";
// The other reports (state/reports-store.ts).
const PARKED_KEY = "atlas.reports";
// The answers given so far in the guided flow, which are no report yet.
const ANSWERS_KEY = "atlas.guided";
const SAVE_AFTER_MS = 300;

function save() {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(takeSnapshot()));
    const { answers, templates, layout } = useRequestStore.getState();
    sessionStorage.setItem(ANSWERS_KEY, JSON.stringify({ answers, templates, layout }));
    sessionStorage.setItem(PARKED_KEY, JSON.stringify(useReportsStore.getState().parked));
  } catch {
    // Storage is full or blocked: the reports stay usable, they are only not kept.
  }
}

function restore() {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? "null", asType);
    if (isSnapshot(saved)) applySnapshot(saved);
    const guided = JSON.parse(sessionStorage.getItem(ANSWERS_KEY) ?? "null", asType);
    if (guided?.answers && PAGE_ARRANGEMENT_IDS.includes(guided.layout)) {
      const { answers, templates, layout } = guided;
      useRequestStore.setState({ answers, templates, layout });
    }
    const parked: unknown = JSON.parse(sessionStorage.getItem(PARKED_KEY) ?? "[]", asType);
    if (Array.isArray(parked)) useReportsStore.setState({ parked: parked.filter(isSnapshot) });
  } catch {
    // Not readable: start with an empty canvas.
  }
}

// With the API on, the report itself is on the server. Only the answers of one that is edited in the guided
// flow are kept, so a reload of a step does not start it from scratch (owner request 2026-12-22).
const EDITING_KEY = "atlas.editing";

function keepEditing() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(EDITING_KEY) ?? "null", asType);
    if (saved?.editing && saved.answers && PAGE_ARRANGEMENT_IDS.includes(saved.layout)) {
      const { editing, answers, templates, structures, sections, layout, freeform } = saved;
      useRequestStore.setState({ editing, answers, templates, structures, sections, layout, freeform });
    }
  } catch {
    // Not readable: the flow starts empty.
  }
  return useRequestStore.subscribe(({ editing, answers, templates, structures, sections, layout, freeform }) => {
    try {
      if (editing) sessionStorage.setItem(EDITING_KEY, JSON.stringify({ editing, answers, templates, structures, sections, layout, freeform }));
      else sessionStorage.removeItem(EDITING_KEY);
    } catch {
      // Storage is full or blocked: the answers stay usable, they are only not kept.
    }
  });
}

/** Mount once, in `_app`. */
export function useDraftSession() {
  useEffect(() => {
    if (LIVE) return keepEditing();
    restore();
    let timer: number | undefined;
    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(save, SAVE_AFTER_MS);
    };
    const stops = [useDraftStore, useRequestStore, useGenerationStore, useViewStore, useReportsStore].map((store) =>
      store.subscribe(schedule)
    );
    window.addEventListener("pagehide", save);
    return () => {
      window.clearTimeout(timer);
      stops.forEach((stop) => stop());
      window.removeEventListener("pagehide", save);
    };
  }, []);
}
