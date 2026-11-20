import { LayoutGrid, Link2, ShieldCheck } from "lucide-react";

import { messages } from "@/atlas/platform/messages";

// Icons are decorative; the heading and text carry the meaning (R-20).
// PROPOSED (R-35): 3 columns from 1024px (Tailwind `lg`), 24px gap, 48px vertical padding,
// 40px icon tile with 8px radius.
const icons = [ShieldCheck, Link2, LayoutGrid];

export function ValueStatements() {
  return (
    <section
      aria-label={messages.landing.valuesLabel}
      className="mx-auto max-w-[75rem] px-4 py-12 sm:px-6"
    >
      <ul className="grid gap-6 lg:grid-cols-3">
        {messages.landing.values.map(({ title, body }, index) => {
          const Icon = icons[index];
          return (
            <li key={title} className="flex gap-4">
              <span
                aria-hidden
                className="grid size-10 shrink-0 place-items-center rounded-md bg-accent text-primary"
              >
                <Icon className="size-5" />
              </span>
              <div>
                <h2 className="text-xl leading-snug font-semibold">{title}</h2>
                <p className="mt-1 text-muted-foreground">{body}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
