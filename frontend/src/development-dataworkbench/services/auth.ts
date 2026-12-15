import type { ApiMe, Me } from "./types";
import { ApiError } from "./errors";
import { apiFetch } from "./http";
import { serve } from "./serve";
import { useSessionStore } from "@/development-dataworkbench/state/session-store";

/** A4 / C28. Sign-in itself is MSAL in the browser (features/auth), so only "who am I" is here. */
export function getMe(): Promise<Me> {
  return serve("auth", "getMe", async () => {
    const me = await apiFetch<ApiMe>("/me");
    // The API has no kill switch on /me: GET /usage/me says whether AI work is stopped.
    return { id: me.id, displayName: me.name, email: me.email, role: me.roles[0] ?? "", killSwitch: false };
  }, () => {
    // Dev switch to see the access screens without a backend: NEXT_PUBLIC_FIXTURE_ME=denied | error
    const simulate = process.env.NEXT_PUBLIC_FIXTURE_ME;
    if (simulate === "denied") throw new ApiError("access", 403, null, "demo-correlation-id");
    if (simulate === "error") throw new ApiError("unexpected", 500, null, "demo-correlation-id");
    const user = useSessionStore.getState().user;
    return {
      id: user?.id ?? "demo-user",
      displayName: user?.name ?? "Demo user",
      email: user?.email ?? "demo.user@example.org",
      role: "admin",
      killSwitch: false,
    };
  });
}
