import { cn } from "cn";

import styles from "./robot.module.css";

// The AI assistant as a small robot (owner request 2026-12-22). Decorative: the words beside it say what it does.
export function Robot({ working = false, className }: { working?: boolean; className?: string }) {
  return (
    <svg aria-hidden data-robot={working ? "working" : "still"} viewBox="0 0 32 32" className={cn("size-8 shrink-0", styles.robot, working && styles.working, className)}>
      <g className={styles.body}>
        <path d="M16 7V4.5" className="stroke-chosen" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="16" cy="3.4" r="1.9" className={cn("fill-chosen", styles.light)} />
        <rect x="3.2" y="12.5" width="2.6" height="6" rx="1.3" className="fill-chosen" />
        <rect x="26.2" y="12.5" width="2.6" height="6" rx="1.3" className="fill-chosen" />
        <rect x="6" y="7" width="20" height="16" rx="5" className="fill-chosen" />
        <rect x="8.6" y="10" width="14.8" height="9" rx="3.4" className="fill-card" />
        <g className={styles.eyes}>
          <rect x="11.6" y="12.3" width="2.4" height="4.4" rx="1.2" className={cn("fill-chosen", styles.eye)} />
          <rect x="18" y="12.3" width="2.4" height="4.4" rx="1.2" className={cn("fill-chosen", styles.eye)} />
        </g>
        <rect x="8.2" y="24.6" width="2.4" height="5" rx="1.2" className={cn("fill-chosen", styles.arm)} />
        <rect x="21.4" y="24.6" width="2.4" height="5" rx="1.2" className={cn("fill-chosen", styles.arm)} />
        <path d="M12 24.4h8v3.2a2.4 2.4 0 0 1-2.4 2.4h-3.2a2.4 2.4 0 0 1-2.4-2.4z" className="fill-chosen" />
      </g>
    </svg>
  );
}
