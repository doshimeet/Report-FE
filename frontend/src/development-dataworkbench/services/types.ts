// Request and response shapes. PROVISIONAL: every field list in docs/api is a frontend request, not
// an agreed contract. When the OpenAPI client is generated, these are replaced by its types, and
// only this file (and the service files that import it) changes. The shapes used by the calls the
// editor makes are already the API's own (snake_case, as its openapi.json gives them).

import type { AppSettings } from "@/development-dataworkbench/domain/app-settings";
import type { ClarifyQuestion } from "@/development-dataworkbench/domain/clarify";
import type { ElementLook } from "@/development-dataworkbench/domain/element-look";
import type { RequestFields } from "@/development-dataworkbench/domain/request";
import type { RunStage } from "@/development-dataworkbench/domain/generation";
import type { WidgetDraft, WidgetKind, WidgetSize } from "@/development-dataworkbench/domain/widget";

export type Id = string;
export type EntityKind = "widgets" | "pages" | "reports";

// --- Auth and me (A4, C28)
export interface Me {
  id: Id;
  displayName: string;
  email: string;
  role: string; // OPEN: role values
  killSwitch: boolean;
}

// --- Config (B1, B2)
export interface Persona {
  id: Id;
  version: number;
  name: string;
  audience: string;
  tone: string;
  length: string;
  outline: string[];
}

// --- Intake and clarification
export interface CreateReportInput {
  fields: RequestFields;
}
export interface NewReportInput {
  title?: string;
  intake: Intake;
}
/** A period of whole years, or of months when both are given (1 to 12). */
export interface ApiPeriod {
  from: number;
  to: number;
  from_month?: number;
  to_month?: number;
}
export interface Intake {
  request: string;
  report_type: string;
  persona: { id: Id; version: number };
  audience: string;
  tone: string;
  length: string;
  economies: string[];
  indicators: IndicatorRef[];
  period: ApiPeriod;
  /** The author's role in their own words. Left out unless they gave one. */
  role?: string;
  /** The source chips chosen (GET /config/sources). Empty: no choice was made. */
  sources?: string[];
  /** The report is meant to leave the organisation, so an internal source cannot be chosen. */
  external_publishing?: boolean;
  /** The pages picked in the guided flow. Null or left out: the plan follows the report type. */
  pages?: (TemplatePage | WidgetsPage)[] | null;
  /** The sections written around the widgets, in order. Left out: the widgets alone. */
  sections?: SectionChoice[];
}
/** A section of the report: one of GET /config/report-sections, or the author's own (own-…). findings marks the place of the widgets. */
export interface SectionChoice {
  id: string;
  title?: string;
  about?: string;
}
/** PUT /reports/{id}/sections */
export interface SectionsInput {
  sections: SectionChoice[];
  /** Writes the sections the report has already again as well. */
  rewrite?: boolean;
}
export interface SectionsSaved {
  report: ApiReport;
  /** The job that writes them. Null when nothing is to be written. */
  job_id: string | null;
}
export interface TemplatePage {
  template: string;
  layout: string;
}
/** A page of widgets the author built. */
export interface WidgetsPage {
  title?: string | null;
  layout: string;
  widgets: WidgetChoiceInput[];
}
/** A widget the author built. Its elements show its indicator unless they name their own. */
export interface WidgetChoiceInput {
  title?: string | null;
  width: ApiWidget["width"];
  elements: ApiElement[];
  /** One of the request's indicators. Left out, the next one in turn. */
  indicator?: IndicatorRef | null;
  layout?: ApiWidgetLayout | null;
}
export interface ApiElement {
  type: ElementType;
  chart_type?: ChartType | null;
  figures?: "one" | "all" | null;
  /** What a text is about, in a widget of several texts. */
  topic?: "findings" | "trend" | "comparison" | null;
  /** In the same row as the element before it, side by side. */
  beside?: boolean | null;
  /** What it shows, when that is not the indicator of the widget. */
  indicator?: (IndicatorRef & { name?: string }) | null;
}
/** The answers of the guided report that a change in words can touch. An element names its indicator as the form does. */
export interface FormPlan {
  economies: { code: string; name: string }[];
  indicators: string[];
  period: { from: number; to: number; from_month?: number | null; to_month?: number | null } | null;
  widgets: { id: string | null; title: string; elements: (Omit<ApiElement, "indicator" | "beside"> & { indicator: string | null })[] }[];
}
/** The answers after a change, and what was done. available is true when the AI model read the words. */
export interface FormChange extends FormPlan {
  available: boolean;
  changed: boolean;
  text: string;
}
/** What the guided report asks widgets for: its answers, and how much data each indicator has. */
export interface SuggestInput {
  request: string;
  audience: string;
  economies: string[];
  period: FormPlan["period"];
  data: { indicator: string; values: number; economies: number; years: number }[];
}
/** The widgets the AI model suggests. available is false when it gave none. */
export interface FormSuggestions {
  available: boolean;
  widgets: { theme: "figures" | "text" | "map"; title: string; elements: FormPlan["widgets"][number]["elements"] }[];
}
/** Layout only, in canvas units. */
export interface ApiWidgetLayout {
  width_px?: number | null;
  height_px?: number | null;
  /** The author started a page with it. Any other widget runs on from the one before. */
  page_break_before?: boolean | null;
  /** The order of its parts. Left out: the usual one. */
  sections?: string[] | null;
  removed_sections?: ("title" | "source")[] | null;
  /** The format of its title and its source. The words of a text have theirs in the content (TextContent.style). */
  section_styles?: { title?: TextStyle | null; source?: TextStyle | null } | null;
}
/** A page template as GET /config/page-templates gives it: the layouts it offers and its widgets. */
export interface ApiPageTemplate {
  id: string;
  label: string;
  layouts: string[];
  widgets: { type: ApiType; width: "third" | "half" | "full" }[];
}
/** With no source, the indicator is from data360. */
export interface IndicatorRef {
  source?: string;
  database: string;
  id: Id;
}
export interface ClarifyResponse {
  questions: ClarifyQuestion[];
  resolved: ResolvedName[];
}
export interface ResolvedName {
  type: "economy" | "indicator";
  name: string;
  code: string | null;
}
export interface ClarifyAnswer {
  questionId: string;
  optionId?: string;
  text?: string;
}
export interface EconomyMatch {
  code: string;
  name: string;
  is_group: boolean;
  /** 100 for an exact match. */
  score: number;
}
export interface IndicatorMatch {
  database: { id: Id; name: string };
  id: Id;
  name: string;
  periodicity: string | null;
  /** The first and the last year with values, such as "1960-2024". */
  years: string | null;
  /** Whether the economy of the search has values. Null when no economy was named. */
  available: boolean | null;
}

// --- Report, pages, widgets (canvas C1 to C13)
export interface WidgetSummary {
  id: Id;
  type: WidgetKind;
  title: string;
  size: WidgetSize;
  stage: RunStage;
  hidden: boolean;
  failureCode: string | null; // OPEN (Q3)
  verifiedCount: number;
  claimCount: number;
  rowVersion: number;
}
export interface PageLayout {
  columns: number; // OPEN (Q5)
  widgets: { id: Id; size: WidgetSize; order: number; breakBefore?: boolean }[];
}
export interface PageSummary {
  id: Id;
  layout: PageLayout;
  widgets: WidgetSummary[];
  rowVersion: number;
}
export interface ReportDetail {
  id: Id;
  title: string;
  pages: PageSummary[];
  rowVersion: number;
}
export interface MoveWidgetInput {
  pageOrder?: Id[];
  moveWidget?: { widgetId: Id; fromPageId: Id; toPageId: Id; index: number };
  baseRowVersion: number;
}
/** POST /widgets. addWidget sends it with the id of the page. */
export interface AddWidgetInput {
  type: ApiType;
  title?: string;
  width?: ApiWidget["width"];
  /** With type combined, and only then: what the widget is made of. */
  elements?: ApiElement[];
  layout?: ApiWidgetLayout;
  /** An empty text to write in. Otherwise a job fills the widget from the source. */
  by_hand?: boolean;
  /** Left out, the first indicator of the request. */
  indicator?: IndicatorRef;
  instruction?: string;
  /** An image widget: the picture it starts with. It is ready at once and no job fills it. */
  content?: Partial<ImageContent>;
}
export interface WidgetDraftResponse {
  draft: WidgetDraft;
  claims: ClaimVerdict[];
  rowVersion: number;
}
export interface ClaimVerdict {
  claimId: Id;
  verdict: string; // OPEN: the server decides every verdict
}
export interface WidgetFlagsPatch {
  hidden?: boolean; // OPEN (Q8)
}

// The report as GET /reports/{id} returns it, with the fields the editor reads.
export type ElementType = "narrative" | "kpi" | "chart" | "table" | "map" | "image";
/** combined: several elements in one widget. */
export type ApiType = ElementType | "combined";
/** A number that names its claim. */
export interface Mark {
  claim: Id;
  display: string;
  verified: boolean;
}
export type Piece = { text: string } | Mark;
export interface TextContent {
  /** bullet and number are one line of a list each. */
  blocks: { type: "paragraph" | "heading" | "bullet" | "number"; children: Piece[] }[];
  /** The format of all its words. Left out: as every other text. */
  style?: TextStyle | null;
}
export interface TextStyle {
  size?: number;
  family?: "sans" | "serif" | "mono";
  bold?: boolean;
  italic?: boolean;
  align?: "start" | "center" | "end" | "justify";
  color?: "ink" | "muted" | "primary" | "navy";
}
export interface KpiContent {
  items: { label: string; value: Mark; unit: string; period: string }[];
  /** How many figures are shown, for a widget built from elements. */
  figures?: "one" | "all";
  look?: ElementLook;
}
export type ChartType = "line" | "bar" | "area" | "pie" | "scatter";
export interface ChartContent {
  chart_type: ChartType;
  allowed_chart_types: ChartType[];
  x?: { title: string };
  y: { title: string; unit?: string };
  /** How the author wants it drawn: the titles of its axes and so on. Absent when nothing was chosen. */
  look?: ElementLook;
  /** id: the same when the data are read again. Not from an API that is not updated yet. */
  series: { id?: Id; name: string; points: (Mark & { x: string; y: number })[] }[];
}
/** The latest value of each economy, for a map. */
export interface MapContent {
  indicator: { id: Id; database_id: string; name: string };
  unit: string;
  year: number;
  look?: ElementLook;
  values: (Mark & { economy: string; name: string; value: number })[];
}
/** A picture the author chose. image_id is null until one is uploaded (POST /images). */
export interface ImageContent {
  image_id: Id | null;
  alt: string;
  fit: "contain" | "cover";
}
export interface TableContent {
  columns: { key: string; label: string; unit?: string }[];
  rows: Record<string, string | Mark>[];
  look?: ElementLook;
}
export type ElementContent = TextContent | KpiContent | ChartContent | TableContent | MapContent | ImageContent;
export interface CombinedContent {
  /** beside: in the same row as the element before it. content is null for a new element until its job fills it. */
  elements: { id?: Id; type: ElementType; content: ElementContent | null; beside?: boolean }[];
}
/** PUT /widgets/{id}/elements: the elements as they should be. index names one the widget has now; without it, a new one. */
export interface ElementSlot extends ApiElement {
  index?: number;
}
export interface ElementsChanged {
  widget: ApiWidget;
  /** The job that fills a new element with data, or null. */
  job_id: string | null;
}
/** The operations of a computation query: a fixed list, and never a formula (owner request 2026-12-24). */
export type ComputeOperation = "add" | "subtract" | "average" | "minimum" | "maximum" | "growth" | "share" | "rank";
/** POST /data/compute */
export interface ComputeQuery {
  operation: ComputeOperation;
  claim_ids: Id[];
  /** series: one result for each period, across the economies. periods: one for each economy, across its years. */
  across: "series" | "periods";
  over: "year" | "whole" | null;
  order: "highest" | "lowest" | null;
  /** Subtract: a period, or a series by one of its claims. */
  first: string | null;
  second: string | null;
  chart: "bar" | "line" | "table" | null;
}
export interface ComputedPoint extends Mark {
  year: number;
  /** A result over several periods has the first and the last: 2019/2023. */
  period: string;
  value: number;
}
/** Figures worked out from other figures. Every result has a claim, which names the claims it came from. */
export interface Computation {
  id: Id;
  type: "computation";
  operation: ComputeOperation;
  across: ComputeQuery["across"];
  over: ComputeQuery["over"];
  order: ComputeQuery["order"];
  first: { id: string; name: string } | null;
  second: { id: string; name: string } | null;
  chart: ComputeQuery["chart"];
  unit: { code: string; name: string };
  method: string;
  of: { id: string; name: string }[];
  periods: string[];
  series: { id: Id; name: string | null; economy: { code: string; name: string } | null; points: ComputedPoint[] }[];
  missing: { period: string; series: string[]; reason: "no-value" | "covers-less" | "base-not-positive" }[];
  notes: { code: "rates-added" | "includes-group"; text: string }[];
  inputs: Id[];
  citation: string;
}
/** element_id is empty until the API has answered, for a widget of one element. */
export interface WidgetComputation extends Computation {
  element_id: Id;
}
export interface ApiWidget {
  id: Id;
  type: ApiType;
  title: string;
  state: "planned" | "generating" | "failed" | "draft" | "finalised" | "hidden";
  width: "third" | "half" | "full";
  row_version: number;
  source_line: string | null;
  verified: { n: number; m: number } | null;
  /** retryable is false when another try fails the same way, as when the source has no values. */
  failure: { reason: string; retryable: boolean } | null;
  plan: { indicator: { name?: string; id: Id }; economies: string[]; period: { from: number; to: number }; elements?: ApiElement[] } | null;
  content: ElementContent | CombinedContent | null;
  insight: { children: Piece[] } | null;
  /** What it shows in place of the figures of an element. Left out for a widget without one, and by an older API. */
  computations?: WidgetComputation[];
  layout?: ApiWidgetLayout | null;
  /** Which section of the report this text is. Left out for any other widget. `from`: the widgets on show when it was written. */
  section?: SectionChoice & { title: string; from?: Id[] | null };
  /** What the AI model proposed and nobody has answered yet. One at a time. */
  proposal?: Proposal | null;
}
/** POST /images */
export interface ApiImage {
  id: Id;
  type: string;
  width: number;
  height: number;
}
export interface ApiPage {
  id: Id;
  title: string;
  columns: number;
  widgets: ApiWidget[];
}
export interface ApiReport {
  id: Id;
  title: string;
  status: "intake" | "planning" | "outline" | "generating" | "draft" | "finalised";
  row_version: number;
  intake: Intake;
  verified: { n: number; m: number } | null;
  current_version: { id: Id; number: number } | null;
  /** Each claim in short, by its ID. indicator is the name of its indicator. */
  claims: Record<string, { indicator: string }>;
  pages: ApiPage[];
  /** The page and the section of the canvas each widget is on. Null until they were kept (domain/place-ids.ts). */
  places?: Record<Id, { page_id: Id; section_id: Id }> | null;
  /** The address of each page of the canvas, by its ID (domain/page-paths.ts). */
  page_paths?: Record<Id, string> | null;
  /** What the author chose for the published application. Left out by an API that is not updated yet. */
  settings?: AppSettings | null;
}
/** PUT /reports/{id}/outline: one page, with its widgets in order. */
export interface OutlinePage {
  id: Id;
  widgets: { id: Id }[];
}
/** PATCH /pages/{id}/layout. widgets is the whole page in its new order. */
export interface PageLayoutInput {
  title?: string;
  columns?: number;
  widgets?: { id: Id; width?: ApiWidget["width"] }[];
}
/** An element with data takes its style, how many figures show, and its look, sent whole: null takes the look off. */
export type ElementEdit = TextContent | ImageContent | { chart_type?: ChartType; figures?: "one" | "all"; look?: ElementLook | null };
/** PATCH /widgets/{id}/draft: only what changed. */
export interface WidgetDraftInput {
  title?: string;
  state?: "draft" | "hidden";
  /** A text takes its blocks, a chart its chart type, an image its picture. */
  content?: ElementEdit | { elements: { index: number; content: ElementEdit }[] };
  /** Null removes it. */
  insight?: { children: Piece[] } | null;
}
export interface AddedWidget {
  widget: ApiWidget;
  /** Null for a text written by hand. */
  job_id: Id | null;
}

// --- Proposals (C15 to C18)
/** What the AI model made of a widget on request. title, content and insight are null where nothing would change. */
export interface Proposal {
  id: Id;
  widget_id: Id;
  instruction: string;
  status: "pending" | "accepted" | "rejected";
  title: string | null;
  /** New blocks of a text, or another style of a chart. */
  content: Partial<TextContent> | Partial<ChartContent> | null;
  insight: { children: Piece[] } | null;
  verified: { n: number; m: number } | null;
}
/** GET /reports/{id}/suggestions: a widget worth adding, and why. type and indicator go to POST /widgets. */
export interface Suggestion {
  type: "kpi" | "chart" | "table";
  indicator: IndicatorRef;
  name: string;
  reason: string;
}

// --- Versions, finalise, cost, export (C14, C27, D, E, F, H)
/** GET /versions/{id}: one version with the claims it was written from. */
export interface VersionDetail {
  id: Id;
  number: number;
  claims: ClaimEvidence[];
}
export interface VersionSummary {
  id: Id;
  reportId: Id;
  number: number;
  createdAt: string;
  claimsVerified: number;
  claimsTotal: number;
}
/** The stages of a report, in order (GET /reports, GET /reports/{id}). */
export type ReportStatus = "intake" | "planning" | "outline" | "generating" | "draft" | "finalised";
/** One report of GET /reports, as the API sends it. */
export interface ApiReportListItem {
  id: Id;
  title: string;
  status: ReportStatus;
  updated_at: string;
  /** Null for a report that was never generated. */
  verified: { n: number; m: number } | null;
}
/** One report of the list, as the screens read it. */
export interface ReportListItem {
  id: Id;
  title: string;
  status: ReportStatus;
  updatedAt: string;
  /** n of the m numbers it shows match their claim. */
  verified: { n: number; m: number };
}
/** GET /me, as the API sends it. */
export interface ApiMe {
  id: Id;
  name: string;
  email: string;
  roles: string[];
}
export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}
export interface VersionCost {
  totalUsd: number;
  lines?: { widgetId: Id; usd: number }[];
}
export interface ExportStatus {
  id: Id;
  status: "queued" | "running" | "done" | "failed";
  failureCode: string | null;
}
export interface ApiVersion {
  id: Id;
  number: number;
  /** generation_complete or finalised. */
  event: string;
  created_at: string;
  verified: { n: number; m: number } | null;
  /** Null until the checks have run. */
  checks: { run_id: Id; decision: "pass" | "fail"; blocking: number; warn: number; info: number } | null;
}
export interface ExportAccepted extends JobAccepted {
  export_id: Id;
}

// --- Jobs (C19 to C24)
export interface Job {
  id: Id;
  status: "queued" | "running" | "done" | "failed" | "cancelled";
  progress?: { done: number; total: number };
}
export interface JobEvent {
  id: string | null;
  type: string; // OPEN (Q4): event names and sequence number
  data: unknown;
}
export interface JobAccepted {
  job_id: Id;
}
/** A job as GET /jobs/{id} returns it. Each event of its stream carries it whole. */
export interface ApiJob {
  id: Id;
  status: "queued" | "running" | "succeeded" | "failed" | "cancelled";
  widgets: { widget_id: Id; state: ApiWidget["state"]; stage: "claims" | "write" | null }[];
  error: { code: string; message: string } | null;
  /** What the job did so far, in order. Left out by an API from before it. */
  steps?: ApiStep[];
}
/** One thing the API really did: a call to Data360, or what it made of the answers. */
export interface ApiStep {
  id: number;
  type: "understand" | "source" | "plan" | "build" | "write" | "check";
  status: "running" | "done" | "failed";
  /** The tool of the data source that was called. */
  tool: string | null;
  /** An indicator, a search, or the title of a widget. */
  subject: string | null;
  /** The AI model, or the rules that work without one. */
  by: "model" | "rules" | null;
  /** live: answered now. kept: answered a moment ago. saved: from a reply saved earlier. */
  source: "live" | "kept" | "saved" | null;
  count: number | null;
  at: string;
  ms: number | null;
}

// --- Evidence and claims (C25, C26)
/** The claim behind one number, with the fields the evidence panel reads. */
export interface ClaimEvidence {
  id: Id;
  value: string;
  unit: { name: string } | null;
  indicator: { name: string };
  database: { name: string };
  economy: { name: string };
  period: string;
  source: { name: string; source_row_id: string };
  retrieved_at: string;
  fingerprint?: string;
  evidence_url: string | null;
  methodology: string | null;
  /** Only on a figure that was calculated: the claims it was worked out from. */
  calculation?: { computation_id: Id; operation: ComputeOperation; inputs: Id[] };
}
export interface ClaimsSummary {
  verified: number;
  total: number;
}

// --- Usage and admin (C29, G1, G2)
export interface Usage {
  [field: string]: unknown; // OPEN: fields not agreed
}
export interface KillSwitchState {
  on: boolean;
  changedBy: string | null;
  changedAt: string | null;
}

// --- Data360 integration (docs/api/data360-integration.md). PROVISIONAL like the rest of this file.

/** A Data360 indicator, by its database and its id. */
export interface IndicatorKey {
  database_id: Id;
  indicator_id: Id;
}
/** L3 GET /indicators/{database_id}/{indicator_id} */
export interface IndicatorDetail {
  database: { id: Id; name: string };
  id: Id;
  name: string;
  unit: string | null;
  definition: string | null;
  methodology: string | null;
  source_organisation: string | null;
  citation: string | null;
  source_url: string | null;
  license: string | null;
  last_updated: string | null;
  /** Served from the MCP's snapshot: the metadata may be out of date. */
  stale: boolean;
}
/** The years with values for one economy (L4, and D1's coverage). */
export interface Coverage {
  economy: string;
  from: number;
  to: number;
}
/** D1 POST /data/query */
export interface DataQuery {
  indicators: IndicatorKey[];
  economies: string[];
  period: ApiPeriod;
  /** Dimension filters such as { SEX: "_T" }. Left out for totals. */
  filters?: Record<string, string>;
  /** The last year with a value, per economy (stat cards). */
  latest_only?: boolean;
}
/** About how much a data query reads, before it is made. */
export interface DataEstimate {
  indicators: (IndicatorKey & { values: number; seconds: number; background: boolean; too_large: boolean })[];
  most_values: number;
}
export interface DataPoint {
  year: number;
  /** As the source has it: 2023, 2023-Q4 or 2023-12. */
  period?: string;
  value: number;
  claim_id: Id;
}
export interface DataSeries {
  indicator: { database_id: Id; id: Id; name: string };
  economy: { code: string; name: string };
  unit: string | null;
  points: DataPoint[];
}
export interface DataResult {
  /** Empty when there is no data at all: not an error. */
  series: DataSeries[];
  coverage: Coverage[];
  missing: { economy: string; years: number[] }[];
  citation: string | null;
  source_url: string | null;
  retrieved_at: string;
  query_id: Id;
}

/** R1 POST /requests/parse */
export type RequestTopic = "economies" | "indicators" | "period";
export interface ParseInput {
  messages: { role: "user" | "assistant"; text: string }[];
  /** The report the chat sits beside: its economies and years hold until others are named. */
  context?: { economies?: string[]; period?: ApiPeriod | null };
}
export interface ParsedFields {
  economies: { code: string; name: string }[];
  indicators: { database_id: Id; id: Id; name: string }[];
  period: ApiPeriod | null;
}
export interface ParsedQuestion {
  topic: RequestTopic;
  suggestions: string[];
  /** The last message added nothing readable, so the same question is asked again. */
  unclear: boolean;
}
export type ParseResult =
  | { complete: false; fields: ParsedFields; question: ParsedQuestion }
  | {
      complete: true;
      fields: ParsedFields;
      assumed: RequestTopic[];
      from_report: RequestTopic[];
      limited: boolean;
      unresolved: { type: "economy" | "indicator"; name: string }[];
    };

/** H1, H2, H3 */
export interface ApiChat {
  id: Id;
  /** Empty until the first message: the backend names the chat after the first question. */
  title: string;
  updated_at: string;
  archived: boolean;
  report_id: Id | null;
  document_id: Id | null;
}
export interface ChatPatch {
  title?: string;
  archived?: boolean;
  document_id?: Id | null;
}
export interface ApiQuote {
  text: string;
  document_id: Id | null;
  source: string;
  verdict: "verified" | null;
}
/** A chat widget: a canvas widget (section 7), with the D1 query it was filled from. */
export type ApiChatWidget = ApiWidget & { query_id?: Id | null };
/** H5. An assistant message carries the rest while streaming ends, or once it is done. */
export type ApiChatMessage =
  | { id: Id; role: "user"; at: string; text: string }
  | {
      id: Id;
      role: "assistant";
      at: string;
      status: "streaming" | "done" | "stopped" | "failed";
      agent: string;
      /** Null on a message no one was asked for, such as the first one beside a new report. */
      model: string | null;
      /** Why no AI model answered, when model is "rules". */
      model_note?: string | null;
      text: string;
      quotes: ApiQuote[];
      question: ParsedQuestion | null;
      request: ParsedFields | null;
      widgets: ApiChatWidget[];
      /** Where each widget went, by its id here. */
      added: Record<Id, { report_id: Id; widget_id: Id }[]>;
      /** What was done for the reply. */
      steps?: ApiStep[];
      /** Changes to the report beside the chat. Nothing changes until one is applied. */
      changes?: ApiChange[];
      /** Messages ready to send. */
      suggestions?: string[];
      /** The last paragraph of `text`, when it closes a reply with data. */
      closing?: string | null;
      /** Set when the reply failed. */
      error?: { code: string } | null;
    };
/** A change a chat reply proposes. */
export type ApiChange =
  | { action: "chart_type"; widget_id: Id; element: number | null; title: string; value: ChartType }
  | { action: "rename" | "rewrite"; widget_id: Id; title: string; value: string }
  | { action: "remove"; widget_id: Id; title: string }
  | { action: "rename_report"; title: string; value: string }
  /** What the report covers. Every value is fetched again, so it makes a new report. */
  | { action: "request"; title: string; period?: ApiPeriod; economies?: string[]; added?: string[]; removed?: string[] };
/** H6: the reply's stream. */
export type ChatEvent =
  | { event: "steps"; data: ApiStep[] }
  | { event: "token"; data: { text: string } }
  | { event: "question"; data: ParsedQuestion }
  | { event: "quotes"; data: ApiQuote[] }
  | { event: "widgets"; data: ApiChatWidget[] }
  | { event: "done"; data: ApiChatMessage }
  | { event: "error"; data: { code: string } };
/** H10 */
export interface FromChatInput {
  chat_id: Id;
  message_id: Id;
  widget_ids: Id[];
  page_id: Id | null;
  /** For a new report: writes the suggested sections around the widgets. */
  organize?: boolean;
}
export interface FromChatResult {
  report_id: Id;
  /** The job that writes the sections, or null. */
  job_id?: Id | null;
  widgets: ApiWidget[];
}

/** F1, F2 */
export interface ApiDocument {
  id: Id;
  name: string;
  type: string;
  size_bytes: number;
  status: "processing" | "ready" | "failed";
  failure_code?: "unreadable" | "too_large" | "unsupported_type" | null;
  created_at: string;
}
/** F4 */
export interface DocumentPassage {
  document_id: Id;
  source: string;
  text: string;
  page: number | null;
  verdict: "verified" | null;
}
