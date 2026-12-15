"use client";

import type { ReactNode } from "react";

import { messages } from "@/development-dataworkbench/platform/messages";
import { SAMPLES_ALLOWED } from "@/development-dataworkbench/services/config";
import { useSessionStore } from "@/development-dataworkbench/state/session-store";
import { AccessScreen } from "./AccessScreen";

// Shows the access screens in place of the whole app when GET /me refuses the signed-in user
// ("denied"), cannot reach the backend ("unavailable") or fails ("error").
// In live mode the app also waits for the check to pass, so nothing renders before the backend has
// answered and nothing falls back to sample data. In demo and mixed mode every other state renders
// the app at once, as before.
export function AccessGate({ children }: { children: ReactNode }) {
  const access = useSessionStore((state) => state.access);
  if (access === "denied" || access === "unavailable" || access === "error") return <AccessScreen kind={access} />;
  if (!SAMPLES_ALLOWED && access !== "granted") {
    return (
      <main id="main" className="flex min-h-screen items-center justify-center px-4">
        <p role="status" className="text-base text-ink-muted">
          {messages.auth.checking}
        </p>
      </main>
    );
  }
  return <>{children}</>;
}
