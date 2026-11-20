import type { MutableRefObject } from "react";

import { messages } from "@/atlas/platform/messages";

import type { HeroMode } from "./use-hero";
import styles from "./hero.module.css";

const m = messages.landing.hero;

const modes: { mode: HeroMode; label: string; short: string }[] = [
  { mode: "freeform", label: m.modeFreeform, short: m.modeFreeformShort },
  { mode: "single", label: m.modeSingle, short: m.modeSingleShort },
  { mode: "multi", label: m.modeMulti, short: m.modeMultiShort },
];

// Floating mode switcher, purely visual on the landing page: the three items are spans, hidden
// from assistive technology and not focusable. The simulated cursor "clicks" them, and the filled
// pill follows the layout mode, so the state is not colour alone (R-20). Replay moved to the
// storyboard controller. Below 961px the short labels show (the phone stage is about 290px wide).
export function HeroDock({
  mode,
  pressedItem,
  itemRefs,
}: {
  mode: HeroMode;
  pressedItem: HeroMode | null;
  itemRefs: MutableRefObject<Partial<Record<HeroMode, HTMLElement | null>>>;
}) {
  const active = pressedItem ?? mode;
  return (
    <div
      className={`${styles.dock} flex items-center gap-1.5 rounded-full border border-border bg-card/95 p-[5px] shadow-[var(--hero-shadow-dock)] backdrop-blur-md`}
    >
      {modes.map(({ mode: value, label, short }) => (
        <span
          key={value}
          ref={(node) => {
            itemRefs.current[value] = node;
          }}
          aria-hidden
          data-active={active === value ? "true" : undefined}
          data-pressing={pressedItem === value ? "true" : undefined}
          className="rounded-full px-2 py-2 text-xs font-semibold min-[961px]:px-3.5 whitespace-nowrap text-muted-foreground transition-[background-color,color,transform] select-none data-[active=true]:bg-accent-foreground data-[active=true]:text-card data-[pressing=true]:scale-95"
        >
          <span className={styles.dockLong}>{label}</span>
          <span className={styles.dockShort}>{short}</span>
        </span>
      ))}
    </div>
  );
}
