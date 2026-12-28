import { asType } from "@/development-dataworkbench/domain/as-type";
import { apiFetch, apiStream } from "./http";
import { seg, serve } from "./serve";
import type { ApiError } from "./errors";
import type { Id, Job, JobEvent } from "./types";

/** C22: the polling fallback, and the first call after a dropped connection. */
export function getJob(jobId: Id): Promise<Job> {
  return serve("jobs", "getJob", () => apiFetch(`/jobs/${seg(jobId)}`));
}

/** C24 */
export function cancelJob(jobId: Id): Promise<Job> {
  return serve("jobs", "cancelJob", () => apiFetch(`/jobs/${seg(jobId)}/cancel`, { method: "POST" }));
}

/**
 * C23: SSE progress stream. Returns a stop function. Live only: in fixture mode the generation
 * store keeps simulating progress, so this does nothing and closes at once.
 */
export function subscribeJobEvents(
  jobId: Id,
  onEvent: (event: JobEvent) => void,
  onClose: (error: ApiError | null) => void,
  live: boolean
): () => void {
  if (!live) {
    onClose(null);
    return () => {};
  }
  return apiStream(
    `/jobs/${seg(jobId)}/events`,
    (raw) => {
      let data: unknown = raw.data;
      try {
        data = JSON.parse(raw.data, asType);
      } catch {
        // keep the raw text
      }
      onEvent({ id: raw.id, type: raw.event, data });
    },
    onClose
  );
}
