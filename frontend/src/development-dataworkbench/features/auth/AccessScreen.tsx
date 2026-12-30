"use client";

import { messages } from "@/development-dataworkbench/platform/messages";
import { useSessionStore } from "@/development-dataworkbench/state/session-store";
import { AppBar } from "@/development-dataworkbench/features/shell/AppBar";
import { AppFooter } from "@/development-dataworkbench/features/shell/AppFooter";

import { UserAvatar } from "./UserAvatar";

const m = messages.auth;

// A clear access error instead of a blank page. "denied" is a person who signed in with Entra ID
// but is not on the allow-list (GET /me answered 403). "unavailable" is a backend that could not be
// reached. "error" is any other failure of the check.
// The app bar keeps Sign out, so they can leave or switch account.
export function AccessScreen({ type: kind }: { type: "denied" | "unavailable" | "error" }) {
  const correlationId = useSessionStore((state) => state.accessCorrelationId);
  const retryAccess = useSessionStore((state) => state.retryAccess);
  const denied = kind === "denied";
  const title = denied ? m.deniedTitle : kind === "unavailable" ? m.unavailableTitle : m.errorTitle;
  const body = denied ? m.deniedBody : kind === "unavailable" ? m.unavailableBody : m.errorBody;

  return (
    <div className="flex min-h-screen flex-col">
      <AppBar withNav={false}>
        <UserAvatar />
      </AppBar>
      <main id="main" className="flex flex-1 items-center justify-center px-4 py-16">
        <div role="alert" className="max-w-lg text-center">
          <h1 className="text-2xl font-bold text-ink">{title}</h1>
          <p className="mt-3 text-base text-ink-muted">{body}</p>
          {correlationId ? <p className="mt-3 text-sm text-ink-muted">{m.reference(correlationId)}</p> : null}
          {denied ? null : (
            <button
              type="button"
              onClick={retryAccess}
              className="mt-6 inline-flex min-h-11 items-center rounded-button bg-primary px-4 text-sm font-semibold text-primary-foreground outline-none hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {m.retry}
            </button>
          )}
        </div>
      </main>
      <AppFooter />
    </div>
  );
}
