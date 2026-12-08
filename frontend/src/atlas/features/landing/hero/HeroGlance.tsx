import { messages } from "@/atlas/platform/messages";
import { ClaimValue } from "@/components/ui/claim-value";

import styles from "./hero.module.css";

const m = messages.landing.glance;

// The hero's side panel: what a report summary looks like. The figures are invented and labelled
// as sample data (R-37). They still go through ClaimValue (R-01) with no verdict, so no badge shows
// (R-02): a sample number is never presented as checked. Each shows its period (R-06).
export function HeroGlance() {
  return (
    <section aria-label={m.label} className={styles.glance}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-bold text-white">{m.heading}</h2>
        <span className={styles.chip}>{m.sample}</span>
      </div>
      <ul className="mt-4 grid gap-2.5">
        {m.rows.map((row) => (
          <li key={row.label} className={styles.glanceRow}>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-white">{row.label}</span>
              <span className="block text-xs text-white/70">{row.period}</span>
            </span>
            <span className={styles.glanceValue}>
              <ClaimValue value={row.value} format={row.format} />
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs leading-5 text-white/70">{m.note}</p>
    </section>
  );
}
