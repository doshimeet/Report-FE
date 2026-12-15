import type { ReactNode } from "react";
import { cn } from "cn";

export const TILE_TONES = ["sky", "lilac", "peach", "mint", "rose"] as const;
export type TileTone = (typeof TILE_TONES)[number] | "plain";

export const toneAt = (index: number): TileTone => TILE_TONES[index % TILE_TONES.length];

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

/** The tile's own classes, for a button or a toggle item (the layouts are a single-choice group). */
export function tileClass(tone: TileTone, className?: string) {
  return cn(
    `tile-tone-${tone} group relative flex h-24 w-full min-w-0 items-stretch justify-start overflow-hidden rounded-2xl text-start whitespace-normal`,
    "transition-shadow hover:shadow-[0_8px_24px_-8px_rgb(0_34_68/0.25)]",
    FOCUS,
    className
  );
}

// Presentational (R-27). The inside of a gallery tile, after Canva's template cards (owner request
// 2026-12-10): the name and a short count on the left, and on the right a page thumbnail, tilted a
// little, that straightens on hover (only under motion-safe). The thumbnail is decorative: the
// visible name carries the meaning (R-20).
export function GalleryTileBody({
  name,
  meta,
  thumbnail,
  chosen = false,
}: {
  name: string;
  meta?: string;
  thumbnail: ReactNode;
  /** The tile is filled navy (its own classes), so its text turns white. */
  chosen?: boolean;
}) {
  return (
    <>
      <span className="relative z-10 flex w-[56%] min-w-0 flex-col justify-center gap-0.5 ps-4 pe-2">
        <span className={cn("text-sm leading-snug font-bold", chosen ? "text-white" : "text-ink-heading")}>
          <span className="line-clamp-2">{name}</span>
        </span>
        {meta ? (
          <>
            <span className="sr-only">, </span>
            <span className={cn("text-xs", chosen ? "text-white/90" : "text-ink-muted")}>{meta}</span>
          </>
        ) : null}
      </span>
      <span
        aria-hidden
        className="absolute end-[-0.75rem] top-3 w-[46%] -rotate-6 rounded-lg bg-card p-1 shadow-[0_10px_24px_-8px_rgb(0_34_68/0.35)] motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:-translate-y-1 motion-safe:group-hover:rotate-0"
      >
        {thumbnail}
      </span>
    </>
  );
}
