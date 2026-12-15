import { BadgeCheck, FileSearch, LayoutGrid, type LucideIcon } from "lucide-react";

import { messages } from "@/development-dataworkbench/platform/messages";
import { Reveal } from "@/development-dataworkbench/features/shell/Reveal";

const m = messages.landing;

// One line icon per statement, in the order of messages.landing.values: status badge, evidence,
// canvas. Decorative: the heading and text carry the meaning (R-20).
const ICONS: readonly LucideIcon[] = [BadgeCheck, FileSearch, LayoutGrid];

// Feature cards (design refresh 2026-12-11, after the owner's reference page): a centred heading,
// then three white widget cards with a tinted icon chip and a primary-blue title. Cards fade up one
// after another the first time they scroll into view and lift a little on hover.
// Contrast: primary on white 10.3:1, ink-muted 6.4:1.
export function ValueStatements() {
  return (
    <section aria-labelledby="landing-values-title" className="mx-auto max-w-[75rem] px-4 py-20 sm:px-6">
      <Reveal className="flex flex-col items-center gap-2 text-center">
        <h2
          id="landing-values-title"
          className="text-[clamp(1.75rem,3vw,2.5rem)] leading-tight font-extrabold tracking-[-0.03em] text-ink-heading"
        >
          {m.valuesHeading}
        </h2>
      </Reveal>
      <ul className="mt-10 grid gap-5 lg:grid-cols-3">
        {m.values.map(({ title, body }, index) => {
          const Icon = ICONS[index % ICONS.length];
          return (
            <Reveal as="li" key={title} delay={index * 0.1} className="min-w-0">
              <div className="widget-card lift h-full p-7">
                <span aria-hidden className="grid size-11 place-items-center rounded-xl bg-tint text-primary">
                  <Icon className="size-5" strokeWidth={1.75} />
                </span>
                <h3 className="mt-5 text-lg leading-snug font-bold text-primary">{title}</h3>
                <p className="mt-2 text-muted-foreground">{body}</p>
              </div>
            </Reveal>
          );
        })}
      </ul>
    </section>
  );
}
