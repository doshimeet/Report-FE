import { apiFetch } from "./http";
import { serve } from "./serve";
import type { KillSwitchState } from "./types";

/** G1 */
export function getKillSwitch(): Promise<KillSwitchState> {
  return serve("admin", "getKillSwitch", () => apiFetch("/admin/kill-switch"), () => ({
    on: false,
    changedBy: null,
    changedAt: null,
  }));
}

/** G2: admin only, otherwise 403 access. Turning it on cancels running jobs for everyone. */
export function setKillSwitch(on: boolean): Promise<KillSwitchState> {
  return serve("admin", "setKillSwitch", () => apiFetch("/admin/kill-switch", { method: "PUT", body: { on } }));
}
