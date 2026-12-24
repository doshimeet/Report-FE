"use client";

import { useEffect } from "react";
import { useMsal } from "@azure/msal-react";

import { ApiError, getMe } from "@/development-dataworkbench/services";
import { useSessionStore } from "@/development-dataworkbench/state/session-store";
import { canDetectAccount } from "./auth-config";

// Two jobs, both keeping session-store in step with sign-in:
// 1. Mirror the MSAL account into the store as the person shown (skipped with the dev bypass). With no
//    MSAL account the demo user is shown: the UI has no Sign in or Sign out. It is kept apart from `user`,
//    whose change checks the access again and closes the open report: the account can be found while someone works.
// 2. Whenever there is a signed-in user, ask GET /me whether they are allowed in. 403 means not on
//    the allow-list ("denied"); a backend that cannot be reached is "unavailable"; anything else
//    that fails is "error". Both of those offer a retry.
export function SessionBridge() {
  const { accounts } = useMsal();
  const account = accounts[0] ?? null;
  const userId = useSessionStore((state) => state.user?.id ?? null);
  const attempt = useSessionStore((state) => state.accessAttempt);

  useEffect(() => {
    useSessionStore.setState({
      account:
        canDetectAccount && account
          ? { id: account.localAccountId, name: account.name || account.username, email: account.username }
          : null,
    });
  }, [account]);

  useEffect(() => {
    if (!userId) {
      useSessionStore.setState({ me: null, access: "idle", accessCorrelationId: null });
      return;
    }
    let cancelled = false;
    useSessionStore.setState({ access: "checking", accessCorrelationId: null });
    getMe()
      .then((me) => {
        if (!cancelled) useSessionStore.setState({ me, access: "granted" });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const denied = error instanceof ApiError && error.status === 403;
        const unavailable = error instanceof ApiError && error.kind === "unavailable";
        useSessionStore.setState({
          me: null,
          access: denied ? "denied" : unavailable ? "unavailable" : "error",
          accessCorrelationId: error instanceof ApiError ? error.correlationId : null,
        });
      });
    return () => {
      cancelled = true;
    };
  }, [userId, attempt]);

  return null;
}
