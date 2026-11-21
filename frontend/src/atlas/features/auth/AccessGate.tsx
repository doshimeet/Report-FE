"use client";

import type { ReactNode } from "react";

import { useSessionStore } from "@/atlas/state/session-store";
import { AccessScreen } from "./AccessScreen";

// Shows the access screens in place of the whole app when GET /me refuses the signed-in user
// ("denied") or fails ("error"). Every other state renders the app.
export function AccessGate({ children }: { children: ReactNode }) {
  const access = useSessionStore((state) => state.access);
  if (access === "denied" || access === "error") return <AccessScreen kind={access} />;
  return <>{children}</>;
}
