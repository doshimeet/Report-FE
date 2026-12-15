// Request and response shapes. PROVISIONAL: every field list in docs/api is a frontend request, not
// an agreed contract. When the OpenAPI client is generated, these are replaced by its types, and
// only this file (and the service files that import it) changes. The shapes used by the calls the
// editor makes are already the API's own (snake_case, as its openapi.json gives them).

import type { ClarifyQuestion } from "@/atlas/domain/clarify";
import type { RequestFields } from "@/atlas/domain/request";
import type { RunStage } from "@/atlas/domain/generation";
import type { WidgetDraft, WidgetKind, WidgetSize } from "@/atlas/domain/widget";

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
export interface Intake {
  request: string;
  report_type: string;
  persona: { id: Id; version: number };
  audience: string;
  tone: string;
  length: string;
  economies: string[];
  indicators: IndicatorRef[];
  period: { from: number; to: number };
  mode?: "freeform" | "guided";
  output_layout?: import("./report-document").OutputLayout;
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
  kind: "economy" | "indicator";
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
  kind: WidgetKind;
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
  /** An empty text to write in. Otherwise a job fills the widget from the source. */
  by_hand?: boolean;
  /** Left out, the first indicator of the request. */
  indicator?: IndicatorRef;
  additional_indicators?: IndicatorRef[];
  display?: WidgetDisplay;
  year?: number;
  period?: { from: number; to: number };
  economies?: string[];
  rich_text?: boolean;
  studio?: import("@/atlas/domain/studio-widget").StudioContent;
  section_id?: Id;
  after_widget_id?: Id;
  add_to_outline?: boolean;
  instruction?: string;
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
export type ApiType = "narrative" | "kpi" | "chart" | "table" | "studio";
export type WidgetDisplay = "line" | "bar" | "area" | "pie" | "scatter" | "map" | "stats";
/** A number that names its claim. */
export interface TextStyle {
  bold?: boolean; italic?: boolean; underline?: boolean; strike?: boolean;
  size?: number; color?: string; family?: "sans" | "serif" | "mono";
}
export interface Mark {
  claim: Id;
  display: string;
  verified: boolean;
  style?: TextStyle;
}
export type Piece = { text: string; style?: TextStyle } | Mark;
export interface TextContent {
  blocks: { type: "paragraph" | "heading" | "heading1" | "heading2" | "quote" | "bullets" | "numbered" | "rule";
    children: Piece[]; align?: "start" | "center" | "end" | "justify" }[];
  format?: "richtext";
}
export interface KpiContent {
  items: { label: string; value: Mark; unit: string; period: string }[];
}
interface ChartAxis {
  title: string;
  unit?: string;
}
export interface SeriesChartContent {
  chart_type: "line" | "bar" | "area";
  allowed_chart_types: ("line" | "bar" | "area")[];
  y: ChartAxis;
  series: { name: string; economy?: string; points: (Mark & { x: string; y: number })[] }[];
}
export interface SnapshotChartContent {
  chart_type: "map" | "pie";
  allowed_chart_types: ("map" | "pie")[];
  y: ChartAxis;
  items: { economy: string; name: string; period: string; number: number; value: Mark }[];
  missing: string[];
}
export interface ScatterChartContent {
  chart_type: "scatter";
  allowed_chart_types: ["scatter"];
  x: ChartAxis;
  y: ChartAxis;
  points: { economy: string; name: string; period: string; x: number; y: number; x_value: Mark; y_value: Mark }[];
  unmatched: number;
}
export type ChartContent = SeriesChartContent | SnapshotChartContent | ScatterChartContent;
export interface TableContent {
  columns: { key: string; label: string }[];
  rows: Record<string, string | Mark>[];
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
  plan: {
    indicator: IndicatorRef & { name?: string };
    additional_indicators?: (IndicatorRef & { name?: string })[];
    display?: WidgetDisplay;
    economies: string[];
    period: { from: number; to: number };
    unit?: string | null;
    query?: { tool: string; arguments: Record<string, string | number> };
  } | null;
  content: TextContent | KpiContent | ChartContent | TableContent | import("@/atlas/domain/studio-widget").StudioContent | null;
  insight: { children: Piece[] } | null;
}
export interface ApiPage {
  id: Id;
  title: string;
  columns: number;
  widgets: ApiWidget[];
  sections?: import("./report-document").LayoutSection[];
  frame?: import("./report-document").CanvasBox | null;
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
  claims: Record<string, { indicator: string; source?: string; dataset?: string; evidence_url?: string | null }>;
  pages: ApiPage[];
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
/** PATCH /widgets/{id}/draft: only what changed. */
export interface WidgetDraftInput {
  title?: string;
  state?: "draft" | "hidden";
  /** A text takes its blocks, a chart its chart type. */
  content?: TextContent | Pick<ChartContent, "chart_type"> | import("@/atlas/domain/studio-widget").StudioContent;
  /** Null removes it. */
  insight?: { children: Piece[] } | null;
}
export interface AddedWidget {
  widget: ApiWidget;
  /** Null for a text written by hand. */
  job_id: Id | null;
}

// --- Proposals (C15 to C18)
export interface Proposal {
  id: Id;
  widgetId: Id;
  status: "pending" | "accepted" | "rejected";
  payload: unknown; // OPEN (Q2): whole widget or diff
}

// --- Versions, finalise, cost, export (C14, C27, D, E, F, H)
export interface VersionSummary {
  id: Id;
  reportId: Id;
  number: number;
  createdAt: string;
  claimsVerified: number;
  claimsTotal: number;
}
export interface ReportListItem {
  id: Id;
  title: string;
  updatedAt: string;
  hasUnfinalisedChanges: boolean;
  latestVersion: VersionSummary | null;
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
  progress?: { done: number; total: number };
  published_version_id?: string;
  widgets: { widget_id: Id; state: ApiWidget["state"]; stage: "claims" | "write" | null }[];
  error: { code: string; message: string } | null;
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
  evidence_url: string | null;
  methodology: string | null;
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
