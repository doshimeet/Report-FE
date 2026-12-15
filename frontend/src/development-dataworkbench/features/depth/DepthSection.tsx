import type { ReactNode } from "react";
import { cn } from "cn";

import { depthSectionDomId, type DepthSectionId } from "@/development-dataworkbench/domain/depth";
import { messages } from "@/development-dataworkbench/platform/messages";

import { DEPTH_ICONS } from "./depth-icons";

const m = messages.depth;

// One full-screen section of the In depth page: exactly the space under the 48px workspace bar.
// The heading names the section with its menu icon; the body is the section's own div (data-slot)
// for its widgets. Report builder passes the canvas editor as `children` and drops the heading so
// the editor gets the whole screen. Presentational (R-27).
export const DEPTH_SCREEN = "h-[calc(100dvh-3rem)] snap-start";

export function DepthSection({
  id,
  tinted,
  bare,
  hero,
  children,
}: {
  id: DepthSectionId;
  tinted?: boolean;
  /** A hero heading and subtext in place of the section's name and description; the name then
   *  sits above them as a small label. */
  hero?: { title: string; text: string };
  /** No heading or padding: the children fill the screen (the canvas editor). */
  bare?: boolean;
  children?: ReactNode;
}) {
  const Icon = DEPTH_ICONS[id];
  const headingId = `${depthSectionDomId(id)}-title`;
  if (bare) {
    return (
      <section
        id={depthSectionDomId(id)}
        data-depth-section={id}
        aria-labelledby={headingId}
        className={cn("relative flex flex-col overflow-hidden", DEPTH_SCREEN)}
      >
        <h2 id={headingId} className="sr-only">
          {m.sections[id].label}
        </h2>
        {children}
      </section>
    );
  }
  return (
    <section
      id={depthSectionDomId(id)}
      data-depth-section={id}
      aria-labelledby={headingId}
      // At least one screen: a section whose widgets need more room grows rather than overlapping.
      className={cn("flex min-h-[calc(100dvh-3rem)] snap-start flex-col", tinted ? "bg-[var(--sky)]" : "bg-card")}
    >
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-10 sm:px-10">
        <div className="flex flex-col gap-3">
          <p className="inline-flex items-center gap-3">
            <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-navy">
              <Icon aria-hidden className="size-5 text-splash" />
            </span>
            {hero ? (
              <span className="text-xs font-bold tracking-[0.14em] text-ink-muted uppercase">{m.sections[id].label}</span>
            ) : null}
          </p>
          <h2
            id={headingId}
            className={cn(
              "font-extrabold tracking-[-0.02em] text-ink-heading",
              hero ? "max-w-4xl text-4xl leading-[1.08] sm:text-5xl" : "text-4xl"
            )}
          >
            {hero ? hero.title : m.sections[id].label}
          </h2>
          <p className="max-w-3xl text-lg text-ink-muted">{hero ? hero.text : m.sections[id].description}</p>
        </div>
        {children ? (
          <div data-slot={id} className="flex min-h-0 flex-1 flex-col">
            {children}
          </div>
        ) : (
          <div
            data-slot={id}
            className={cn(
              "flex min-h-0 flex-1 items-center justify-center rounded-3xl border-2 border-dashed p-6",
              tinted ? "border-[var(--sky-line)] bg-card" : "border-[var(--sky-line)] bg-tint"
            )}
          >
            <p className="max-w-sm text-center text-sm text-ink-muted">{m.slotNote}</p>
          </div>
        )}
      </div>
    </section>
  );
}
