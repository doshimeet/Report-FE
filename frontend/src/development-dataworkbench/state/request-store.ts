// Request state. The request is report input, so it is draft state, not view state (R-30).
// FIXTURE while the API is off. With it on, the request is sent with POST /reports (see development-dataworkbench/live).

import { create } from "zustand";

import { EMPTY_REQUEST, type RequestFields } from "@/development-dataworkbench/domain/request";
import { SAMPLE_REQUEST } from "@/development-dataworkbench/demo/request";
import { DEFAULT_ARRANGEMENT, type PageArrangementId } from "@/development-dataworkbench/domain/page-layout";
import type { PageTemplateId } from "@/development-dataworkbench/domain/page-template";
import type { ReportSection } from "@/development-dataworkbench/domain/report-sections";
import type { WidgetStructure } from "@/development-dataworkbench/domain/widget-structure";
import { LIVE } from "@/development-dataworkbench/live/mode";

/** What a request puts in the report: the widgets of each template, in order, at the size and the
 *  number per page of the arrangement. */
export interface PagePlan {
  templates: PageTemplateId[];
  /** With the API on: the widgets the person built, in place of templates (owner request 2026-12-20). */
  widgets?: WidgetStructure[];
  layout: PageArrangementId;
  /** No page templates: the widgets go on a freeform canvas (owner request 2026-12-14). */
  freeform?: boolean;
  /** The sections written around the widgets. Left out: the widgets alone. */
  sections?: ReportSection[];
}

export const newReportId = () => `report-${crypto.randomUUID().slice(0, 8)}`;

// With the API on, Continue makes a real report, so the form starts empty.
const DEFAULT_REQUEST = LIVE ? EMPTY_REQUEST : SAMPLE_REQUEST;

/** The report whose request is open in the guided flow. */
export interface EditedReport {
  id: string;
  title: string;
  /** The request as the report has it, so only what a changed one names is chosen anew. */
  request: string;
  /** The report as it was read, to know whether it has changed since. */
  from: string;
}

interface RequestState {
  /** The report's own id, the root of its JSON. A new one for each new report. */
  reportId: string;
  setReportId: (id: string) => void;
  /** True once the new-report form has been submitted: a report context exists. */
  created: boolean;
  create: () => void;
  /** Puts the request back to its defaults (owner request 2026-12-12). The widgets on the canvas stay. */
  clearRequest: () => void;
  fields: RequestFields;
  setField: <K extends keyof RequestFields>(key: K, value: RequestFields[K]) => void;
  /** A search from the home page: a new report request with the search as its text, so the
   *  new-report form opens on the canvas. */
  startFromSearch: (query: string) => void;
  /** The "Get started" journey made the request: the report exists, and the canvas loads its
   *  proposed pages on arrival instead of opening the new-report form. */
  startFromJourney: (fields: RequestFields) => void;
  /** The report the guided flow's answers come from (owner request 2026-12-22). Null: a new request. */
  editing: EditedReport | null;
  /** Leaves that report, or the answers so far, for an empty request. */
  startOver: () => void;
  /** The guided flow's answers so far. Apart from `fields`, so filling in the form for another report
   *  never changes the one that is open. */
  answers: RequestFields;
  setAnswer: <K extends keyof RequestFields>(key: K, value: RequestFields[K]) => void;
  /** The guided flow's last two answers (owner request 2026-12-12). `templates` is null until the
   *  person changes the suggested pages, so the suggestions follow the other answers. */
  templates: PageTemplateId[] | null;
  /** With the API on, the widgets in place of the templates. Null until the person changes the suggested ones. */
  structures: WidgetStructure[] | null;
  setStructures: (structures: WidgetStructure[] | null) => void;
  /** The sections of the report around its widgets. Null until the person changes the suggested ones. */
  sections: ReportSection[] | null;
  setSections: (sections: ReportSection[] | null) => void;
  layout: PageArrangementId;
  setTemplates: (templates: PageTemplateId[] | null) => void;
  setLayout: (layout: PageArrangementId) => void;
  /** The guided flow's Freeform choice: no page templates, a freeform canvas. */
  freeform: boolean;
  setFreeform: (freeform: boolean) => void;
  /** The guided flow made the whole request, pages included: the canvas loads those pages
   *  and generates them at once (owner request 2026-12-12: the person gets the report directly). */
  startReport: (fields: RequestFields, pages: PagePlan) => void;
  /** One-shot: set by startReport, consumed by the canvas. */
  pendingPages: PagePlan | null;
  consumePendingPages: () => PagePlan | null;
  /** One-shot: set by the journey, consumed by the canvas when it loads the report. */
  autoLoad: boolean;
  /** The report came from the guided flow, so the canvas does not offer the guided approach (owner request
   *  2026-12-11). Kept for the tab's session in memory; a new request from the form keeps it. */
  fromGuided: boolean;
  consumeAutoLoad: () => boolean;
}

export const useRequestStore = create<RequestState>()((set, get) => ({
  reportId: newReportId(),
  setReportId: (reportId) => set({ reportId }),
  created: false,
  create: () => set({ created: true }),
  clearRequest: () => set({ created: false, fields: DEFAULT_REQUEST }),
  fields: DEFAULT_REQUEST,
  setField: (key, value) => set((state) => ({ fields: { ...state.fields, [key]: value } })),
  startFromSearch: (query) =>
    set((state) => ({
      created: false,
      reportId: newReportId(),
      templates: null,
      structures: null,
      sections: null,
      layout: DEFAULT_ARRANGEMENT,
      freeform: false,
      fromGuided: false,
      editing: null,
      fields: { ...state.fields, request: query },
      answers: { ...state.answers, request: query },
    })),
  startFromJourney: (fields) =>
    set({ created: true, reportId: newReportId(), fields, autoLoad: true, fromGuided: true }),
  editing: null,
  startOver: () =>
    set({ editing: null, answers: DEFAULT_REQUEST, templates: null, structures: null, sections: null, layout: DEFAULT_ARRANGEMENT, freeform: false }),
  answers: DEFAULT_REQUEST,
  setAnswer: (key, value) => set((state) => ({ answers: { ...state.answers, [key]: value } })),
  templates: null,
  structures: null,
  setStructures: (structures) => set({ structures }),
  sections: null,
  setSections: (sections) => set({ sections }),
  layout: DEFAULT_ARRANGEMENT,
  setTemplates: (templates) => set({ templates }),
  setLayout: (layout) => set({ layout }),
  freeform: false,
  setFreeform: (freeform) => set({ freeform }),
  startReport: (fields, pages) =>
    set({ created: true, reportId: newReportId(), fields, pendingPages: pages, fromGuided: true, editing: null }),
  pendingPages: null,
  consumePendingPages: () => {
    const pending = get().pendingPages;
    if (pending) set({ pendingPages: null });
    return pending;
  },
  fromGuided: false,
  autoLoad: false,
  consumeAutoLoad: () => {
    const pending = get().autoLoad;
    if (pending) set({ autoLoad: false });
    return pending;
  },
}));
