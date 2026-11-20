// Session store (R-30): UI-only mock of the Entra ID sign-in. No token, no network, no allow-list.
// The real sign-in (Entra ID, allow-listed users only) replaces `signIn` and `signOut` when the
// backend lands; the shape of `user` is a placeholder for the claims the backend will return.
// The mock session is kept in sessionStorage so a refresh does not sign the person out.

import { useEffect } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export interface SessionUser {
  name: string;
  email: string;
}

// Placeholder identity shown after the mock sign-in. A fixture, not a real account.
const MOCK_USER: SessionUser = { name: "Demo user", email: "demo.user@example.org" };

interface SessionState {
  user: SessionUser | null;
  /** True once the stored session has been read (client only). Guards wait for it. */
  ready: boolean;
  signIn: () => void;
  signOut: () => void;
}

export const useSessionStore = create<SessionState>()(
  persist(
    (set) => ({
      user: null,
      ready: false,
      signIn: () => set({ user: MOCK_USER }),
      signOut: () => set({ user: null }),
    }),
    {
      name: "atlas.session",
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({ user: state.user }),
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

/** Signed in, and the stored session has been read. False until then, so gated UI stays hidden. */
export function useIsSignedIn(): boolean {
  return useSessionStore((state) => state.ready && state.user !== null);
}
