import { messages } from "@/development-dataworkbench/platform/messages";
import { CountUp, Reveal } from "@/development-dataworkbench/features/shell/Reveal";

const m = messages.landing.stats;

// The stats band (design refresh 2026-12-11): a full-width brand-blue band with four large figures
// from the sample report, which count up once when they scroll into view. The figures are invented
// and the band says so (R-37). Contrast on the brand blue #004370: white 10.3:1, white/80 7.0:1.
export function StatsBand() {
  return (
    <section aria-labelledby="landing-stats-title" className="bg-primary text-white dark:bg-navy-2">
      <div className="mx-auto flex max-w-[75rem] flex-col gap-8 px-4 py-16 sm:px-6">
        <Reveal className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h2 id="landing-stats-title" className="text-2xl font-bold tracking-[-0.01em]">
            {m.heading}
          </h2>
          <p className="text-sm text-white/80">{m.sample}</p>
        </Reveal>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {m.items.map((item, index) => (
            <Reveal
              as="li"
              key={item.label}
              delay={index * 0.1}
              className="flex min-w-0 flex-col gap-1 border-t border-white/25 pt-5"
            >
              <CountUp
                value={item.value}
                suffix={item.suffix}
                className="text-5xl leading-none font-bold tracking-[-0.03em]"
              />
              <span className="text-sm text-white/80">{item.label}</span>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
