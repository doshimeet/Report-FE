import { messages } from "@/development-dataworkbench/platform/messages";
import { Reveal } from "@/development-dataworkbench/features/shell/Reveal";

const m = messages.landing.band;

// A band about the editor, under the numbered cards. Static copy only (R-27).
// Light since 2026-12-14 (owner request: brighter, on the defined colours; it was navy-deep): the
// sky tint with white cards on a thin line, the eyebrow in the brand blue.
export function EditorBand() {
  return (
    <section aria-labelledby="landing-band-title" className="overflow-x-clip border-y border-sky-line bg-sky text-ink">
      <div className="mx-auto grid max-w-[75rem] gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:items-center">
        <Reveal from="left">
          <p className="text-xs font-bold tracking-[0.14em] text-primary uppercase">
            {m.eyebrow}
          </p>
          <h2
            id="landing-band-title"
            className="mt-2 text-[clamp(1.75rem,3vw,2.5rem)] leading-tight font-extrabold tracking-[-0.03em] text-ink-heading"
          >
            {m.heading}
          </h2>
          <p className="mt-4 max-w-[42ch] text-ink-muted">{m.body}</p>
        </Reveal>
        <ul className="grid gap-3 sm:grid-cols-3">
          {m.items.map(({ title, body }, index) => (
            <Reveal as="li" from="right" delay={index * 0.1} key={title} className="soft-corners border border-sky-line bg-card p-6 shadow-[0_10px_30px_-12px_color-mix(in_srgb,var(--navy)_18%,transparent)]">
              <h3 className="text-base leading-snug font-bold text-ink-heading">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-ink-muted">{body}</p>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
