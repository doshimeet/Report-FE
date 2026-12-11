import { messages } from "@/atlas/platform/messages";
import { GuidedFlow } from "@/atlas/features/guided/GuidedFlow";

const g = messages.guidedFlow;

// The guided report embedded on the home page (owner request 2026-12-10): the same flow as /guided,
// on the same navy band, under its own h2-level section heading. Finishing opens the canvas.
export function GuidedBand() {
  return (
    <section aria-labelledby="guided-band-title" className="journey-band px-3 py-12 sm:px-4 sm:py-16">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <p className="text-xs font-bold tracking-[0.14em] text-splash uppercase">{g.eyebrow}</p>
          <h2 id="guided-band-title" className="text-3xl font-extrabold tracking-[-0.02em] text-white sm:text-4xl">
            {g.homeTitle}
          </h2>
          <p className="max-w-2xl text-white/80">{g.homeIntro}</p>
        </div>
        <GuidedFlow variant="embedded" />
      </div>
    </section>
  );
}
