import Link from "next/link";

import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";
import { ROUTES } from "@/development-dataworkbench/platform/routes";

// PROPOSED (R-35): 64px bar height, 1200px (75rem) max content width, 32px logo tile.
// White surface is the PROPOSED --card colour (not in FOUNDATIONS).
export function LandingHeader() {
  return (
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex h-16 max-w-[75rem] items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href={ROUTES.home}
          className="flex items-center gap-2 rounded-button text-base font-bold text-accent-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span
            aria-hidden
            className="grid size-8 place-items-center rounded-md bg-primary text-base font-bold text-primary-foreground"
          >
            A
          </span>
          {messages.app.name}
        </Link>
        <nav aria-label={messages.landing.navLabel}>
          <Button asChild variant="ghost" size="lg">
            <Link href={ROUTES.chat}>{messages.shell.navReportGenerator}</Link>
          </Button>
        </nav>
      </div>
    </header>
  );
}
