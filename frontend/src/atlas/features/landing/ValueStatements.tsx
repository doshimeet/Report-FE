import { messages } from "@/atlas/platform/messages";

const m = messages.landing;

// Numbered cards: the numbers 01 to 03 are decorative order marks, not data, so they are hidden
// from assistive tech and the heading and text carry the meaning (R-20).
// PROPOSED (R-35): 3 columns from 1024px, 16px gap, the "iPhone widget" card (widget-card in
// globals.css: no border, 24px continuous corner, soft shadow), 28px padding, 800-weight
// display heading, uppercase accent eyebrow.
export function ValueStatements() {
  return (
    <section
      aria-labelledby="landing-values-title"
      className="mx-auto max-w-[75rem] px-4 py-16 sm:px-6"
    >
      <p className="text-xs font-bold tracking-[0.14em] text-primary uppercase">
        {m.valuesEyebrow}
      </p>
      <h2
        id="landing-values-title"
        className="mt-2 text-[clamp(1.75rem,3vw,2.5rem)] leading-tight font-extrabold tracking-[-0.03em] text-ink-heading"
      >
        {m.valuesHeading}
      </h2>
      <ul className="mt-8 grid gap-4 lg:grid-cols-3">
        {m.values.map(({ title, body }, index) => (
          <li
            key={title}
            className="widget-card p-7"
          >
            <span
              aria-hidden
              className="block text-[2.5rem] leading-none font-extrabold tracking-[-0.04em] text-accent-blue"
            >
              {String(index + 1).padStart(2, "0")}
            </span>
            <h3 className="mt-5 text-xl leading-snug font-bold text-ink-heading">{title}</h3>
            <p className="mt-2 text-muted-foreground">{body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
