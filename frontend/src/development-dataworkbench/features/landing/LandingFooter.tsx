import { ArrowUpRight } from "lucide-react";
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

function Column({ label, className = "", children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <nav aria-label={label} className={`min-w-0 text-sm ${className}`}>
      <p className="mb-2 font-semibold text-ink-heading">{label}</p>
      <ul className="flex flex-col">{children}</ul>
    </nav>
  );
}

// The landing page's footer: the product name in the headlines' light type, three short lists of links,
// then what the product is and is not (design.md section 8), at a size meant to be read. Light since
// 2026-12-14 (owner request: brighter); rebuilt 2026-12-24.
export function LandingFooter() {
  return (
    <footer className="border-t border-line bg-page text-ink">
      <div className="mx-auto max-w-[90rem] px-5 pt-14 pb-10 min-[60rem]:px-[clamp(2rem,5vw,4.5rem)] min-[60rem]:pt-20">
        <div className="grid gap-12 min-[60rem]:grid-cols-[2fr_3fr] min-[60rem]:gap-[clamp(2rem,4vw,4rem)]">
          <div>
            <p className="max-w-[12ch] text-[clamp(1.75rem,2.6vw,2.375rem)] leading-[1.08] tracking-[-0.04em] text-ink-heading">
              {messages.app.name}
            </p>
            <p className="mt-4 max-w-[36ch] leading-6 text-ink-muted">{m.tagline}</p>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3">
            <Column label={m.productLabel}>
              {LINKS.map(({ href, label }) => (
                <li key={href}><Link href={href} className={LINK}>{label}</Link></li>
              ))}
            </Column>
            <Column label={m.pageLabel}>
              {m.sections.map(([id, label]) => (
                <li key={id}><a href={`#section-${id}`} className={LINK}>{label}</a></li>
              ))}
            </Column>
            <Column label={m.dataLabel} className="max-sm:col-span-2">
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
        <div className="mt-14 grid gap-2 border-t border-line pt-6 text-sm leading-6 min-[60rem]:grid-cols-[2fr_3fr] min-[60rem]:gap-[clamp(2rem,4vw,4rem)]">
          <p className="font-semibold text-ink-heading">{m.aboutLabel}</p>
          <div className="max-w-[68ch] text-ink-muted">
            <p>{messages.shell.disclaimer}</p>
            {messages.landing.sampleNote ? <p className="mt-2">{messages.landing.sampleNote}</p> : null}
          </div>
        </div>
      </div>
    </footer>
  );
}
