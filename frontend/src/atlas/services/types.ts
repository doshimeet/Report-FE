// Request and response shapes. PROVISIONAL: every field list in docs/api is a frontend request, not
// an agreed contract. When the OpenAPI client is generated, these are replaced by its types, and
// only this file (and the service files that import it) changes.

import type { ClarifyQuestion } from "@/atlas/domain/clarify";
import type { RequestFields, RequestOption } from "@/atlas/domain/request";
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
export interface Persona extends RequestOption {
  version: number;
}

// --- Intake and clarification
export interface CreateReportInput {
  fields: RequestFields;
}
export interface CreatedReport {
  id: Id;
  rowVersion: number;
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
export interface AddWidgetInput {
  mode: "ai" | "manual";
  kind: WidgetKind;
  prompt?: string;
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

// --- Evidence and claims (C25, C26)
export interface ClaimEvidence {
  id: Id;
  [field: string]: unknown; // OPEN: only the claim record (Spec 8.2) is defined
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
