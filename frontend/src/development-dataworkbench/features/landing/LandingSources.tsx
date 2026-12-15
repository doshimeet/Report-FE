import { SOURCES } from "@/development-dataworkbench/domain/request";
import { messages } from "@/development-dataworkbench/platform/messages";
import { Reveal } from "@/development-dataworkbench/features/shell/Reveal";

// "Draws on sources you can check" (design refresh 2026-12-11, from the mockup): the sources a report
// may use, as quiet chips under the hero. The list is the same FIXTURE the request form offers
// (R-26), so the page and the form never disagree. The letter tile is decorative. It sits above
// the hero's water, which runs on under its top and fades out.
export function LandingSources() {
  return (
    <Reveal as="section" aria-labelledby="landing-sources-title" className="relative z-[1] mx-auto flex max-w-[75rem] flex-col items-center gap-4 px-4 pt-10 pb-4 sm:px-6">
      <h2 id="landing-sources-title" className="text-sm font-semibold text-ink-muted">
        {messages.landing.sourcesHeading}
      </h2>
      <ul className="flex flex-wrap justify-center gap-3">
        {SOURCES.map((source) => (
          <li
            key={source.id}
            className="flex h-10 items-center gap-2 rounded-xl border border-line bg-card px-4 text-sm font-semibold text-ink-heading"
          >
            <span aria-hidden className="grid size-5 place-items-center rounded-md bg-tint text-xs font-bold text-primary">
              {source.label.charAt(0)}
            </span>
            {source.label}
          </li>
        ))}
      </ul>
    </Reveal>
  );
}
