import { messages } from "@/atlas/platform/messages";
import { GuidedFlow } from "@/atlas/features/guided/GuidedFlow";
import { Reveal } from "@/atlas/features/shell/Reveal";

const g = messages.guidedFlow;

// The guided report embedded on the home page (owner request 2026-12-10): the same flow as /guided,
// under its own h2-level section heading. Finishing opens the canvas. Since the design refresh
// (2026-12-11) it sits on a light band with the light tracker, as in the mockup.
export function GuidedBand() {
  return (
    <section aria-labelledby="guided-band-title" className="border-y border-line bg-page px-3 py-16 sm:px-4 sm:py-20">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <Reveal className="flex flex-col items-center gap-2 text-center">
          <h2 id="guided-band-title" className="text-3xl font-extrabold tracking-[-0.02em] text-ink-heading sm:text-4xl">
            {g.homeTitle}
          </h2>
          <p className="max-w-2xl text-ink-muted">{g.homeIntro}</p>
        </Reveal>
        <Reveal delay={0.1}>
          <GuidedFlow variant="embedded" />
        </Reveal>
      </div>
    </section>
  );
}
