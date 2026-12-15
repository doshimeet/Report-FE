import { LoaderCircle } from "lucide-react";

import { messages } from "@/development-dataworkbench/platform/messages";

// Shown in place of a signed-in page while the session is checked (owner request 2026-12-11): until
// now the page stayed blank. A spinner (turning only under motion-safe) and the words, said politely
// (R-19, R-20).
export function PageLoading({ label = messages.loading.app }: { label?: string }) {
  return (
    <div role="status" className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-page text-ink-muted">
      <LoaderCircle aria-hidden className="size-7 text-primary motion-safe:animate-spin" />
      <p className="text-sm font-semibold">{label}</p>
    </div>
  );
}
