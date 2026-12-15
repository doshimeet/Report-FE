// The one place that talks HTTP. Adds the bearer token, an Idempotency-Key on mutations, parses
// problem details into ApiError, and reports 401 once so the app can end the session.

import { API_BASE_URL } from "./config";
import { ApiError, kindForStatus, type ProblemDetails } from "./errors";

type TokenProvider = () => Promise<string | null>;
let tokenProvider: TokenProvider = async () => null;
let unauthorizedHandler: () => void = () => {};

/** Registered by AuthProvider once MSAL is ready. Returns null when there is no signed-in user. */
export function setAccessTokenProvider(provider: TokenProvider) {
  tokenProvider = provider;
}
/** Registered by AuthProvider. Called when the API answers 401 after a token refresh. */
export function setUnauthorizedHandler(handler: () => void) {
  unauthorizedHandler = handler;
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  /** Sent as multipart/form-data instead of JSON (uploads). The browser sets its boundary. */
  form?: FormData;
  /** Row version the edit is based on. A stale write returns 409 with the current content. */
  rowVersion?: number;
  /** Reuse the same key when retrying a mutation, so it is never applied twice. */
  idempotencyKey?: string;
  signal?: AbortSignal;
}

function buildUrl(path: string, query?: RequestOptions["query"]): string {
  const url = `${API_BASE_URL}${path}`;
  if (!query) return url;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `${url}?${text}` : url;
}

async function send(path: string, options: RequestOptions): Promise<Response> {
  const method = options.method ?? "GET";
  const headers: Record<string, string> = { Accept: "application/json" };
  const token = await tokenProvider();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body !== undefined && !options.form) headers["Content-Type"] = "application/json";
  if (method !== "GET") headers["Idempotency-Key"] = options.idempotencyKey ?? crypto.randomUUID();
  if (options.rowVersion !== undefined) headers["If-Match"] = String(options.rowVersion); // OPEN: header or body field

  let response: Response;
  try {
    response = await fetch(buildUrl(path, options.query), {
      method,
      headers,
      body: options.form ?? (options.body === undefined ? undefined : JSON.stringify(options.body)),
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError("unavailable", 0, null, null);
  }
  if (response.ok) return response;

  let problem: ProblemDetails | null = null;
  try {
    problem = (await response.json()) as ProblemDetails;
  } catch {
    // Not JSON: keep the status only.
  }
  if (response.status === 401) unauthorizedHandler();
  throw new ApiError(
    kindForStatus(response.status, problem),
    response.status,
    problem?.code ?? null,
    problem?.correlationId ?? response.headers.get("x-correlation-id"),
    problem
  );
}

/** JSON in, JSON out. A 204 resolves to undefined. */
export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await send(path, options);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

/** For file downloads (PDF). */
export async function apiFetchBlob(path: string, options: RequestOptions = {}): Promise<Blob> {
  const response = await send(path, { ...options, method: options.method ?? "GET" });
  return response.blob();
}

/**
 * Server-sent events with the bearer header (EventSource cannot send one). Returns a function that
 * stops the stream. OPEN (Q4): the event id / sequence number format is not agreed yet.
 */
export function apiStream(
  path: string,
  onEvent: (event: { id: string | null; event: string; data: string }) => void,
  onClose: (error: ApiError | null) => void
): () => void {
  const controller = new AbortController();
  void (async () => {
    try {
      const token = await tokenProvider();
      const response = await fetch(buildUrl(path), {
        headers: { Accept: "text/event-stream", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        onClose(new ApiError(kindForStatus(response.status, null), response.status, null, null));
        return;
      }
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        let split: number;
        while ((split = buffer.indexOf("\n\n")) >= 0) {
          const block = buffer.slice(0, split);
          buffer = buffer.slice(split + 2);
          let id: string | null = null;
          let event = "message";
          const data: string[] = [];
          for (const line of block.split("\n")) {
            if (line.startsWith("id:")) id = line.slice(3).trim();
            else if (line.startsWith("event:")) event = line.slice(6).trim();
            else if (line.startsWith("data:")) data.push(line.slice(5).trimStart());
          }
          if (data.length) onEvent({ id, event, data: data.join("\n") });
        }
      }
      onClose(null);
    } catch (error) {
      if (controller.signal.aborted) return;
      onClose(error instanceof ApiError ? error : new ApiError("unavailable", 0, null, null));
    }
  })();
  return () => controller.abort();
}
