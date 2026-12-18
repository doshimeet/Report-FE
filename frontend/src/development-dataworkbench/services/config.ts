// Where the API lives and which services call it.
//   NEXT_PUBLIC_DATA_MODE=live | demo   One mode for the whole app, read once at build time:
//     live  Every service calls the API. No fixture, sample or simulation is ever shown: a failing
//           call shows an error. Use this for any build connected to the backend.
//     demo  No service calls the API. Everything is sample data, labelled as such.
//     unset Development only: NEXT_PUBLIC_API_LIVE lists the live services, so endpoints can be
//           switched on one at a time. The app can then mix live and sample data.
//   NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api/v1
//   NEXT_PUBLIC_API_LIVE=auth,catalog,reports        (or "all"; ignored when DATA_MODE is set)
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

// The landing page's map. Only a public token (pk.) may reach the browser; without one the map is drawn flat.
const mapboxSetting = (process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? "").trim();
export const MAPBOX_TOKEN = mapboxSetting.startsWith("pk.") ? mapboxSetting : "";

export type DataMode = "live" | "demo" | "mixed";

const modeSetting = (process.env.NEXT_PUBLIC_DATA_MODE ?? "").trim().toLowerCase();
const liveSetting = (process.env.NEXT_PUBLIC_API_LIVE ?? "").trim();
const liveServices = new Set(liveSetting.split(",").map((name) => name.trim()).filter(Boolean));

/** "mixed" is the development setting: only the services in NEXT_PUBLIC_API_LIVE are live. */
export const DATA_MODE: DataMode = modeSetting === "live" ? "live" : modeSetting === "demo" ? "demo" : "mixed";

export function isLive(service: ServiceName): boolean {
  if (DATA_MODE === "live") return true;
  if (DATA_MODE === "demo") return false;
  return liveServices.has("all") || liveServices.has(service);
}

/** Sample content (fixtures, simulations, "(sample)" labels) may be shown. Never true in live mode. */
export const SAMPLES_ALLOWED = DATA_MODE !== "live";

// Say once, in development, which services are still on sample data, so a mixed setup is never silent.
if (DATA_MODE === "mixed" && typeof window !== "undefined" && process.env.NODE_ENV !== "production") {
  const sample = SERVICE_NAMES.filter((service) => !isLive(service));
  const live = SERVICE_NAMES.filter((service) => isLive(service));
  if (live.length && sample.length) {
    console.warn(`[dataworkbench] Mixed data: live ${live.join(", ")}; sample ${sample.join(", ")}. Set NEXT_PUBLIC_DATA_MODE=live to use only the API.`);
  }
}
if (modeSetting && DATA_MODE === "mixed") {
  console.warn(`[dataworkbench] NEXT_PUBLIC_DATA_MODE="${modeSetting}" is not live or demo, so it was ignored.`);
}
