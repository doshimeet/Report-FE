import Link from "next/link";

import { messages } from "@/atlas/platform/messages";
import { ROUTES } from "@/atlas/platform/routes";
import { Reveal } from "@/atlas/features/shell/Reveal";

const m = messages.landing.footer;

const LINKS = [
  { href: ROUTES.workspace, label: messages.shell.navReportGenerator },
  { href: ROUTES.reports, label: messages.shell.navReports },
  { href: ROUTES.guided, label: messages.guidedFlow.homeTitle },
] as const;

// The landing page's navy footer (design refresh 2026-12-11): the product name and a line about it,
// a short link list, then the disclaimer (design.md section 8) and the sample-data note (R-37).
// Contrast on navy #002244: white 15.3:1, white/80 10.6:1.
export function LandingFooter() {
  return (
    <footer data-on-dark className="bg-navy text-white">
      <div className="mx-auto flex max-w-[75rem] flex-col gap-10 px-4 pt-14 pb-6 sm:px-6">
        <div className="flex flex-wrap gap-10">
          <Reveal className="flex min-w-0 flex-[2_1_18rem] flex-col gap-2">
            <span className="text-base font-bold">{messages.app.name}</span>
            <p className="max-w-[40ch] text-sm text-white/80">{m.tagline}</p>
          </Reveal>
          <Reveal as="nav" aria-label={m.linksLabel} delay={0.1} className="flex min-w-0 flex-[1_1_10rem] flex-col gap-2 text-sm">
            <span className="font-bold">{m.productLabel}</span>
            {LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="w-fit rounded-sm text-white/80 underline-offset-4 hover:text-white hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-on-dark"
              >
                {link.label}
              </Link>
            ))}
          </Reveal>
        </div>
        <div className="flex flex-col gap-1 border-t border-white/15 pt-5 text-[0.8125rem] leading-5 text-white/80">
          <p>{messages.shell.disclaimer}</p>
          <p>{messages.landing.closingNote}</p>
        </div>
      </div>
    </footer>
  );
}
