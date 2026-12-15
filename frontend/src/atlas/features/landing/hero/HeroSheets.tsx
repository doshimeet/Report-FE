import { EngineMark } from "./HeroMarks";
import styles from "./hero.module.css";

// Decorative report sheets that fade in behind the widgets in the report modes (aria-hidden).
// The header band holds skeleton lines instead of a title and page number: no text.
function Sheet({ className }: { className: string }) {
  return (
    <div aria-hidden className={`${styles.sheet} ${className}`}>
      <div className={`${styles.sheetHead} flex items-center justify-between gap-3 rounded-t-[inherit] border-b border-border bg-muted/50 px-[22px] py-[19px]`}>
        <i className="block h-[7px] w-2/5 rounded-full bg-accent-foreground/30" />
        <i className="block h-[7px] w-8 rounded-full bg-border" />
      </div>
    </div>
  );
}

export function HeroSheets() {
  return (
    <>
      <Sheet className={styles.sheetSingle} />
      <Sheet className={styles.sheetOne} />
      <Sheet className={styles.sheetTwo} />
    </>
  );
}

// Decorative app bar that sits at the top of the stage in the report modes (it replaces the docked
// headline card; the real headline now lives above the window). Skeleton shapes only. Below 961px
// only the mark, one line and the accent pill stay: the extra skeletons carry pageBarMore.
export function HeroPageBar() {
  return (
    <div aria-hidden className={styles.pageBar}>
      <div className="flex items-center gap-3">
        <i className="block size-6 rounded-full bg-primary/25" />
        <i className="block h-[7px] w-24 rounded-full bg-accent-foreground/30" />
        <i className={`${styles.pageBarMore} block h-[7px] w-14 rounded-full bg-border`} />
      </div>
      <div className="flex items-center gap-2">
        <i className={`${styles.pageBarMore} block h-6 w-16 rounded-full bg-muted`} />
        <i className={`${styles.pageBarMore} block h-6 w-16 rounded-full bg-muted`} />
        <i className="block h-6 w-20 rounded-full bg-primary/25" />
      </div>
    </div>
  );
}

// The Development Data Workbench mark in the middle of the freeform canvas: the widgets are its output.
export function HeroHub() {
  return (
    <div aria-hidden className={styles.hub}>
      <span className={styles.hubGlow} />
      <div className={styles.hubMark}>
        <EngineMark />
      </div>
    </div>
  );
}
