// Session store (R-30): holds the signed-in user. There is no Sign in or Sign out in the UI: the
// person is the demo user by default, and SessionBridge swaps in the MSAL account once MSAL has
// verified one. The user is kept in sessionStorage so a refresh keeps it.

import { useEffect } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type { Me } from "@/development-dataworkbench/services/types";

export interface SessionUser {
  /** Entra user ID (account localAccountId). */
  id: string;
  name: string;
  email: string;
}

// Placeholder identity shown until MSAL verifies the real account. A fixture, not a real account.
const MOCK_USER: SessionUser = { id: "demo-user", name: "Demo user", email: "demo.user@example.org" };

/**
 * Result of GET /me for the signed-in user. "denied" is a user who signed in but is not allowed;
 * "unavailable" is a backend that could not be reached (network, 502, 503, 504); "error" is any
 * other failure.
 */
export type AccessStatus = "idle" | "checking" | "granted" | "denied" | "unavailable" | "error";

interface SessionState {
  user: SessionUser | null;
  /** The Microsoft account detected in this browser, or null. Who is shown, and not yet who the backend knows. Not stored. */
  account: SessionUser | null;
  /** True once the stored session has been read (client only). Guards wait for it. */
  ready: boolean;
  /** Current user from GET /me (display name, role, kill switch). Not stored across reloads. */
  me: Me | null;
  access: AccessStatus;
  /** Correlation ID of the failed /me call, shown on the access screens for support. */
  accessCorrelationId: string | null;
  /** Bumped by "Try again" so the /me check runs again. */
  accessAttempt: number;
  retryAccess: () => void;
  signIn: () => void;
  signOut: () => void;
}

export const useSessionStore = create<SessionState>()(
  persist(
    (set) => ({
      user: MOCK_USER,
      account: null,
      ready: false,
      me: null,
      access: "idle",
      accessCorrelationId: null,
      accessAttempt: 0,
      retryAccess: () => set((state) => ({ accessAttempt: state.accessAttempt + 1 })),
      signIn: () => set({ user: MOCK_USER }),
      signOut: () => set({ user: null }),
    }),
    {
      name: "atlas.session",
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({ user: state.user }),
      // An older stored session may hold no user (from the removed Sign out): fall back to the demo user.
      merge: (persisted, current) => ({
        ...current,
        user: (persisted as { user?: SessionUser | null } | undefined)?.user ?? MOCK_USER,
      }),
      // Read storage on the client after mount, so the server and first client render match.
      skipHydration: true,
      onRehydrateStorage: () => () => useSessionStore.setState({ ready: true }),
    }
  )
);

/** Reads the stored session once. Mount it once, in `_app`. */
export function useSessionHydration() {
  useEffect(() => {
    void useSessionStore.persist.rehydrate();
  }, []);
}

/** Signed in and allowed in (GET /me succeeded). False until then, so gated UI stays hidden. */
export function useIsSignedIn(): boolean {
  return useSessionStore((state) => state.ready && state.user !== null && state.access === "granted");
}

/**
 * True once it is known whether the visitor is signed in and allowed. Route guards wait for this
 * before sending anyone home, so a reload does not bounce a signed-in user while /me is loading.
 */
export function useSessionResolved(): boolean {
  return useSessionStore(
    (state) =>
      state.ready &&
      (state.user === null || state.access === "granted" || state.access === "denied" || state.access === "unavailable" || state.access === "error")
  );
}
