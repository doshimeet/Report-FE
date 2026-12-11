import { messages } from "@/atlas/platform/messages";
import { Reveal } from "@/atlas/features/shell/Reveal";

const m = messages.landing.band;

// A dark band about the editor, under the numbered cards. Static copy only (R-27).
// PROPOSED (R-35): navy-deep band, 64px block padding, raised navy-2 cards with the
// widget card corner (soft-corners in globals.css, 24px continuous).
// Text on navy-2: white 13.9:1, white/75 8.1:1, accent-blue 4.9:1 (large, bold).
export function EditorBand() {
  return (
    <section aria-labelledby="landing-band-title" className="bg-navy-deep text-white">
      <div className="mx-auto grid max-w-[75rem] gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:items-center">
        <Reveal from="left">
          <p className="text-xs font-bold tracking-[0.14em] text-accent-blue uppercase">
            {m.eyebrow}
          </p>
          <h2
            id="landing-band-title"
            className="mt-2 text-[clamp(1.75rem,3vw,2.5rem)] leading-tight font-extrabold tracking-[-0.03em]"
          >
            {m.heading}
          </h2>
          <p className="mt-4 max-w-[42ch] text-white/75">{m.body}</p>
        </Reveal>
        <ul className="grid gap-3 sm:grid-cols-3">
          {m.items.map(({ title, body }, index) => (
            <Reveal as="li" from="right" delay={index * 0.1} key={title} className="soft-corners bg-navy-2 p-6">
              <h3 className="text-base leading-snug font-bold">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-white/75">{body}</p>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
