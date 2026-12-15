import type { NextApiRequest, NextApiResponse } from "next";

// Forwards /api/v1/* to the Development Data Workbench API and adds its shared token, so the token stays on the server and
// never reaches the browser (the API takes one token, API_TOKEN, for every caller). Same origin, so
// the browser needs no cross-origin access either.
//   API_UPSTREAM=https://atlas-studio-api.vercel.app/api/v1   where the API lives
//   API_TOKEN=...                                              in .env.local, never in the repo
// It passes the body through untouched (JSON, uploads) and streams the answer back as it comes, so
// the reply and job event streams work too.
//
// Anyone who can load the app can use the API through this route. That is the shared-token design:
// before the app is open to more people, the API needs a sign-in of its own (Entra ID, per person).

export const config = { api: { bodyParser: false, responseLimit: false, externalResolver: true } };

const UPSTREAM = (process.env.API_UPSTREAM ?? "").replace(/\/+$/, "");
const TOKEN = process.env.API_TOKEN ?? "";

// What the app sends and reads; nothing else crosses (no cookies, no host headers).
const REQUEST_HEADERS = ["accept", "content-type", "idempotency-key", "if-match", "last-event-id"];
const RESPONSE_HEADERS = ["content-type", "content-disposition", "cache-control", "etag", "location", "x-correlation-id"];

function problem(res: NextApiResponse, status: number, code: string, title: string) {
  res.status(status).setHeader("Content-Type", "application/problem+json");
  res.end(JSON.stringify({ type: "about:blank", title, status, code, correlation_id: null }));
}

async function bodyOf(req: NextApiRequest): Promise<Buffer | undefined> {
  if (req.method === "GET" || req.method === "HEAD") return undefined;
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  return chunks.length ? Buffer.concat(chunks) : undefined;
}

export default async function proxy(req: NextApiRequest, res: NextApiResponse) {
  if (!UPSTREAM || !TOKEN) {
    // Said plainly in the server log; the browser gets the "unavailable" screen.
    console.error("[api proxy] Set API_UPSTREAM and API_TOKEN (in .env.local) to reach the API.");
    return problem(res, 503, "proxy_not_configured", "The API is not configured");
  }

  const segments = ([] as string[]).concat(req.query.path ?? []);
  const path = segments.map(encodeURIComponent).join("/");
  const query = req.url?.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";

  const headers = new Headers();
  for (const name of REQUEST_HEADERS) {
    const value = req.headers[name];
    if (typeof value === "string") headers.set(name, value);
  }
  headers.set("authorization", `Bearer ${TOKEN}`);

  // The person left (a stopped stream, a closed tab): stop the call to the API too.
  const controller = new AbortController();
  res.on("close", () => {
    if (!res.writableEnded) controller.abort();
  });

  let upstream: Response;
  try {
    const body = await bodyOf(req);
    upstream = await fetch(`${UPSTREAM}/${path}${query}`, {
      method: req.method,
      headers,
      body: body ? new Uint8Array(body) : undefined,
      signal: controller.signal,
      redirect: "manual",
    });
  } catch {
    if (controller.signal.aborted) return res.end();
    return problem(res, 502, "unavailable", "The API could not be reached");
  }

  res.status(upstream.status);
  for (const name of RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) res.setHeader(name, value);
  }
  const streaming = upstream.headers.get("content-type")?.startsWith("text/event-stream");
  // no-transform keeps compression from holding events back.
  if (streaming) res.setHeader("Cache-Control", "no-cache, no-transform");
  if (!upstream.body) return res.end();
  if (streaming) res.flushHeaders();

  const reader = upstream.body.getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      res.write(value);
    }
  } catch {
    // The stream broke or was stopped: end what was sent, and the app reconnects or says so.
  }
  res.end();
}
