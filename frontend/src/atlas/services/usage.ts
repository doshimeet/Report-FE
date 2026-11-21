import { apiFetch } from "./http";
import { serve } from "./serve";
import type { Usage } from "./types";

/** C29 / F2 */
export function getMyUsage(): Promise<Usage> {
  return serve("usage", "getMyUsage", () => apiFetch("/usage/me"));
}
