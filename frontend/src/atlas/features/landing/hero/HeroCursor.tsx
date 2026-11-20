import type { CursorState } from "./use-hero";
import styles from "./hero.module.css";

// Simulated cursor: purely visual, so aria-hidden. The pill repeats the dock item it clicks; below
// 961px the pill is hidden (the arrow and ripple still click the dock) so it cannot run off the
// narrow stage.
export function HeroCursor({ cursor }: { cursor: CursorState }) {
  const classes = [
    styles.cursor,
    cursor.phase !== "hidden" ? styles.cursorVisible : "",
    cursor.phase === "clicking" ? styles.cursorClicking : "",
  ].join(" ");
  return (
    <div
      aria-hidden
      className={classes}
      style={{
        transform: `translate(${cursor.x}px, ${cursor.y}px)`,
        transition: cursor.instant ? "none" : undefined,
      }}
    >
      <span className={styles.ripple} />
      <svg viewBox="0 0 24 24" className={styles.cursorArrow}>
        <path
          d="M4 2.5L19.5 11.2l-6.6 1.7-3.4 6.6L4 2.5z"
          strokeWidth={1.8}
          strokeLinejoin="round"
          className="fill-foreground stroke-card"
        />
      </svg>
      <span className={`${styles.cursorPill} absolute start-[18px] top-[18px] rounded-full bg-accent-foreground px-[9px] py-1 text-xs whitespace-nowrap text-card shadow-md`}>
        {cursor.label}
      </span>
    </div>
  );
}
