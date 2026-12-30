import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import { messages } from "@/development-dataworkbench/platform/messages";
import { ROUTES } from "@/development-dataworkbench/platform/routes";

const m = messages.landing.footer;

const LINKS = [
  { href: ROUTES.chat, label: messages.shell.navReportGenerator },
  { href: ROUTES.reports, label: messages.shell.navReports },
  { href: ROUTES.guided, label: messages.guidedFlow.homeTitle },
] as const;

const LINK =
  "inline-flex w-fit items-center gap-1 rounded-sm py-1 text-ink-muted underline-offset-4 hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

function Column({ label, children }: { label: string; children: ReactNode }) {
  return (
    <nav aria-label={label} className="min-w-0 text-sm">
      <p className="mb-2 font-semibold text-ink-heading">{label}</p>
      <ul className="flex flex-col">{children}</ul>
    </nav>
  );
}

// The landing page's footer (owner request 2026-12-29: polished, and no note that this is a demo): the name with what the
// product does, two short lists of links, then the terms of the data on a line of their own. Light since 2026-12-14
// (owner request: brighter). The sections of the page are not listed: they are right above it.
export function LandingFooter() {
  return (
    <footer className="border-t border-line bg-page text-ink">
      <div className="mx-auto max-w-[90rem] px-5 min-[60rem]:px-[clamp(2rem,5vw,4.5rem)]">
        <div className="grid gap-10 py-12 min-[60rem]:grid-cols-[1fr_auto] min-[60rem]:gap-16">
          <div>
            <p className="flex items-center gap-3 text-base font-semibold text-ink-heading">
              <Image src="/brand/world-bank-globe.png" alt="" width={32} height={32} className="size-8" />
              {messages.app.name}
            </p>
            <p className="mt-3 max-w-[44ch] text-sm leading-6 text-ink-muted">{m.tagline}</p>
          </div>
          <div className="grid grid-cols-2 gap-x-6 min-[60rem]:gap-x-20">
            <Column label={m.productLabel}>
              {LINKS.map(({ href, label }) => (
                <li key={href}><Link href={href} className={LINK}>{label}</Link></li>
              ))}
            </Column>
            <Column label={m.dataLabel}>
              {m.sources.map(([href, label]) => (
                <li key={href}>
                  <a href={href} target="_blank" rel="noreferrer" className={LINK}>
                    {label}
                    <ArrowUpRight aria-hidden className="size-3.5 shrink-0" />
                    <span className="sr-only">({m.newTab})</span>
                  </a>
                </li>
              ))}
            </Column>
          </div>
        </div>
        <div className="border-t border-line py-5 text-[0.8125rem] leading-5 text-ink-muted">
          <p>{messages.shell.dataNote}</p>
          {messages.landing.sampleNote ? <p className="mt-1">{messages.landing.sampleNote}</p> : null}
        </div>
      </div>
    </footer>
  );
}
