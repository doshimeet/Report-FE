import { apiFetch } from "./http";
import type { StudioContent } from "@/atlas/domain/studio-widget";
import { seg } from "./serve";
import type { ApiJob, ApiReport, ApiType, ApiVersion, JobAccepted, TextContent } from "./types";

export interface CanvasBox { x: number; y: number; width: number; height: number }
export type OutputLayout = "document" | "canvas";
export interface CanvasAppearance {
  fill?: string | null;
  border?: string | null;
  border_width?: number | null;
  border_style?: "solid" | "dashed" | "dotted" | null;
  border_radius?: number | null;
  padding?: number | null;
  show_title?: boolean | null;
}

export interface Placement {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  box?: CanvasBox | null;
  appearance?: CanvasAppearance | null;
}
export interface LayoutGroup {
  id: string;
  title: string;
  layout: "stack" | "columns" | "free";
  widgets: Placement[];
  box?: CanvasBox | null;
}
export interface LayoutSection {
  id: string;
  title: string;
  hidden?: boolean;
  box?: CanvasBox | null;
  loose?: boolean;
  auto_fit?: boolean;
  appearance?: CanvasAppearance | null;
  groups: LayoutGroup[];
}
export interface LayoutPage {
  id: string;
  title: string;
  sections: LayoutSection[];
  frame?: CanvasBox | null;
}
export interface DocumentLayout {
  title: string;
  outputLayout: OutputLayout;
  pages: LayoutPage[];
}
export interface WidgetEdit {
  id: string;
  type: ApiType;
  title?: string;
  indicator?: number;
  text?: string;
  rich_text?: TextContent;
  studio?: StudioContent;
  finding?: string;
}
export interface PublishedReport {
  id: string;
  number: number;
  created_at: string;
  report: ApiReport;
  sources: Record<string, { label: string; url: string }[]>;
  can_refresh: boolean;
}
export interface ReportListRow {
  id: string;
  title: string;
  status: ApiReport["status"];
  updated_at: string;
}

export const loadReport = (id: string, signal?: AbortSignal) => apiFetch<ApiReport>(`/reports/${seg(id)}`, { signal });
export const createEmptyCanvas = () => apiFetch<ApiReport>("/reports/blank", { method: "POST", query: { empty_canvas: true } });
export const loadReports = (signal?: AbortSignal) => apiFetch<ReportListRow[]>("/reports", { signal });
export const loadVersions = (id: string) => apiFetch<ApiVersion[]>(`/reports/${seg(id)}/versions`);
export const loadPublished = (id: string, signal?: AbortSignal) => apiFetch<PublishedReport>(`/published/${seg(id)}`, { signal });
export const refreshPublished = (id: string) => apiFetch<JobAccepted>(`/published/${seg(id)}/refresh`, { method: "POST" });
export const publishReport = (id: string) => apiFetch<ApiVersion>(`/reports/${seg(id)}/finalise`, { method: "POST" });
export const startGeneration = (id: string) => apiFetch<JobAccepted>(`/reports/${seg(id)}/generate`, { method: "POST" });
export const retryWidget = (id: string) => apiFetch<JobAccepted>(`/widgets/${seg(id)}/regenerate`, { method: "POST" });
export const retryOutline = (id: string) => apiFetch<JobAccepted>(`/reports/${seg(id)}/outline`, { method: "POST" });

export function saveDocument(id: string, { title, pages }: DocumentLayout, edits: WidgetEdit[], rowVersion: number) {
  return apiFetch<ApiReport>(`/reports/${seg(id)}/document`, {
    method: "PUT", body: { title, pages, edits, row_version: rowVersion },
  });
}

export async function waitForJob(id: string, onUpdate?: (job: ApiJob) => void | Promise<void>) {
  for (;;) {
    const job = await apiFetch<ApiJob>(`/jobs/${seg(id)}`);
    await onUpdate?.(job);
    if (job.status === "succeeded") return job;
    if (job.status === "failed" || job.status === "cancelled") {
      throw new Error(job.error?.message ?? "The job did not finish. Try again.");
    }
    await new Promise((resolve) => setTimeout(resolve, 1250));
  }
}

export function reportError(error: unknown, fallback: string) {
  const issue = error as { status?: number; problem?: { detail?: string; errors?: { message: string }[] } };
  return issue?.problem?.errors?.[0]?.message || issue?.problem?.detail ||
    (error instanceof Error && !issue.status && !("kind" in error) ? error.message : fallback);
}
