// Where the API lives and which services call it. Everything is "fixture" until a service is
// listed in NEXT_PUBLIC_API_LIVE, so endpoints can be switched on one service at a time.
//   NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api/v1
//   NEXT_PUBLIC_API_LIVE=auth,catalog,reports        (or "all")
//   NEXT_PUBLIC_API_SCOPE=api://<backend-client-id>/access_as_user   (optional, see http.ts)

export const SERVICE_NAMES = [
  "auth",
  "catalog",
  "intake",
  "reports",
  "pages",
  "widgets",
  "jobs",
  "evidence",
  "versions",
  "usage",
  "admin",
  // Data360 integration (docs/api/data360-integration.md): the data call and lookups, chats, documents.
  "data",
  "chats",
  "documents",
] as const;
export type ServiceName = (typeof SERVICE_NAMES)[number];

export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "/api/v1").replace(/\/+$/, "");
export const API_SCOPE = process.env.NEXT_PUBLIC_API_SCOPE ?? "";

const liveSetting = (process.env.NEXT_PUBLIC_API_LIVE ?? "").trim();
const liveServices = new Set(liveSetting.split(",").map((name) => name.trim()).filter(Boolean));

export function isLive(service: ServiceName): boolean {
  return liveServices.has("all") || liveServices.has(service);
}
