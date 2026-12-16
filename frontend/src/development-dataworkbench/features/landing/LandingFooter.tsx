import Link from "next/link";

import { messages } from "@/development-dataworkbench/platform/messages";
import { ROUTES } from "@/development-dataworkbench/platform/routes";
import { Reveal } from "@/development-dataworkbench/features/shell/Reveal";

const m = messages.landing.footer;

const LINKS = [
  { href: ROUTES.chat, label: messages.shell.navReportGenerator },
  { href: ROUTES.reports, label: messages.shell.navReports },
  { href: ROUTES.guided, label: messages.guidedFlow.homeTitle },
] as const;

// The landing page's footer: the product name and a line about it, a short link list, then the
// disclaimer (design.md section 8) and the sample-data note (R-37). Light since 2026-12-14 (owner
// request: brighter; it was navy): white with a line on top, links in the brand blue.
export function LandingFooter() {
  return (
    <footer className="border-t border-line bg-card text-ink">
      <div className="mx-auto flex max-w-[90rem] flex-col gap-10 px-5 pt-14 pb-6 min-[60rem]:px-[clamp(2rem,5vw,4.5rem)]">
        <div className="flex flex-wrap gap-10">
          <Reveal className="flex min-w-0 flex-[2_1_18rem] flex-col gap-2">
            <span className="text-base font-bold text-ink-heading">{messages.app.name}</span>
            <p className="max-w-[40ch] text-sm text-ink-muted">{m.tagline}</p>
          </Reveal>
          <Reveal as="nav" aria-label={m.linksLabel} delay={0.1} className="flex min-w-0 flex-[1_1_10rem] flex-col gap-2 text-sm">
            <span className="font-bold text-ink-heading">{m.productLabel}</span>
            {LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="w-fit rounded-sm text-primary underline-offset-4 hover:text-primary-hover hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                {link.label}
              </Link>
            ))}
          </Reveal>
        </div>
        <div className="flex flex-col gap-1 border-t border-line pt-5 text-[0.8125rem] leading-5 text-ink-muted">
          <p>{messages.shell.disclaimer}</p>
          <p>{messages.landing.closingNote}</p>
        </div>
      </div>
    </footer>
  );
}
