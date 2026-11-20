import { Pause, Play, RotateCcw, SkipBack, SkipForward } from "lucide-react";
import type { KeyboardEvent } from "react";
import { useRef } from "react";

import { messages } from "@/atlas/platform/messages";

import { LAST_SCENE, SCENE_COUNT } from "./hero-player";

const m = messages.landing.hero;

const focus =
  "outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";
// PROPOSED (R-35): round icon buttons. Below 961px (touch) Previous, Play or Pause and Next are
// 44px; from 961px they are 32px (Previous, Next) and 40px (Play or Pause).
const iconButton = `${focus} inline-flex shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-full transition-colors aria-disabled:cursor-default aria-disabled:opacity-50`;
const secondaryButton = `${iconButton} size-11 bg-muted text-accent-foreground hover:bg-accent aria-disabled:hover:bg-muted min-[961px]:size-8`;
const primaryButton = `${iconButton} size-11 bg-accent-foreground text-card hover:bg-primary min-[961px]:size-10`;

// Music-player style controller under the stage. A real toolbar of real buttons: Previous, Play or
// Pause (the label swaps, there is no aria-pressed), Next, one marker per scene on a progress track
// (the current marker is filled with a ring, bold and has aria-current, so it is not colour alone)
// and Replay once the storyboard has ended. Left and Right arrows, Home and End move focus along
// the toolbar; Enter and Space activate. Previous and Next use aria-disabled at the ends so focus
// is never lost.
// Two layouts from one markup. From 961px: one row, six markers with visible names on a track.
// Below 961px (phones and tablets): row one is Previous, Play or Pause, Next and the current scene
// name (visible, aria-hidden because the marker and the announcement already name it); row two is
// the six markers as dots (34px wide targets, the names live in their aria-labels) and Replay,
// icon-only under 480px. Replay hands focus to Play or Pause, because the Replay button unmounts.
export function HeroController({
  scene,
  playing,
  ended,
  onPrevious,
  onNext,
  onGoTo,
  onToggle,
  onReplay,
}: {
  scene: number;
  playing: boolean;
  ended: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onGoTo: (index: number) => void;
  onToggle: () => void;
  onReplay: () => void;
}) {
  const toolbarRef = useRef<HTMLDivElement>(null);
  const playRef = useRef<HTMLButtonElement>(null);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
    if (!keys.includes(event.key)) return;
    const toolbar = toolbarRef.current;
    if (!toolbar) return;
    const buttons = Array.from(toolbar.querySelectorAll<HTMLButtonElement>("button"));
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (index < 0) return;
    const rtl = getComputedStyle(toolbar).direction === "rtl";
    const step = event.key === "ArrowRight" ? (rtl ? -1 : 1) : -1;
    let target = index;
    if (event.key === "Home") target = 0;
    else if (event.key === "End") target = buttons.length - 1;
    else target = (index + step + buttons.length) % buttons.length;
    event.preventDefault();
    buttons[target].focus();
  };

  const atStart = scene === 0;
  const atEnd = scene === LAST_SCENE;
  const fill = (scene / LAST_SCENE) * 100;

  return (
    <div
      ref={toolbarRef}
      role="toolbar"
      aria-label={m.controllerLabel}
      onKeyDown={onKeyDown}
      className="flex flex-wrap items-center gap-x-2 gap-y-0 border-t border-border px-3 py-3 min-[961px]:flex-nowrap min-[961px]:items-start min-[961px]:gap-4 min-[961px]:px-5"
    >
      <div className="flex items-center gap-1 pt-px min-[961px]:gap-2">
        <button
          type="button"
          aria-label={m.previousScene}
          aria-disabled={atStart ? "true" : undefined}
          onClick={atStart ? undefined : onPrevious}
          className={secondaryButton}
        >
          <SkipBack aria-hidden className="size-4" />
        </button>
        <button
          type="button"
          ref={playRef}
          aria-label={playing ? m.pause : m.play}
          onClick={onToggle}
          className={primaryButton}
        >
          {playing ? <Pause aria-hidden className="size-5" /> : <Play aria-hidden className="size-5" />}
        </button>
        <button
          type="button"
          aria-label={m.nextScene}
          aria-disabled={atEnd ? "true" : undefined}
          onClick={atEnd ? undefined : onNext}
          className={secondaryButton}
        >
          <SkipForward aria-hidden className="size-4" />
        </button>
      </div>

      {/* Current scene name, phones and tablets only. */}
      <span
        aria-hidden
        className="min-w-0 flex-1 text-sm leading-tight font-semibold text-accent-foreground min-[961px]:hidden"
      >
        {m.sceneNames[scene]}
      </span>

      {/* Line break between the two rows below 961px. */}
      <span aria-hidden className="h-0 basis-full min-[961px]:hidden" />

      <ol aria-label={m.scenesLabel} className="relative m-0 mt-1 flex min-w-0 flex-1 list-none justify-between p-0 min-[961px]:mt-0">
        {/* Track behind the markers: grey for the whole length, blue up to the current scene. */}
        <span aria-hidden className="absolute inset-x-[8.333%] top-[12px] hidden h-0.5 rounded-full bg-border min-[961px]:block">
          <span
            className="block h-full rounded-full bg-primary transition-[width] duration-500"
            style={{ width: `${fill}%` }}
          />
        </span>
        {m.sceneNames.map((name, index) => {
          const current = index === scene;
          const past = index < scene;
          return (
            <li key={name} className="relative flex min-w-0 flex-1 justify-center">
              <button
                type="button"
                aria-label={m.sceneButtonLabel(name, index + 1, SCENE_COUNT)}
                aria-current={current ? "step" : undefined}
                onClick={() => onGoTo(index)}
                className={`${focus} flex min-h-8 min-w-[34px] cursor-pointer touch-manipulation flex-col items-center justify-center gap-1.5 rounded-md min-[961px]:min-h-6 min-[961px]:min-w-6 min-[961px]:justify-start min-[961px]:px-2 min-[961px]:pt-1 min-[961px]:pb-0.5`}
              >
                <span
                  aria-hidden
                  className={`block size-3.5 rounded-full border-2 min-[961px]:size-[18px] border-primary transition-[background-color,box-shadow] ${
                    current
                      ? "bg-primary ring-2 ring-primary ring-offset-2 ring-offset-card"
                      : past
                        ? "bg-primary/45"
                        : "bg-card"
                  }`}
                />
                <span
                  aria-hidden
                  className={`hidden text-xs whitespace-nowrap min-[961px]:block ${
                    current ? "font-semibold text-accent-foreground" : "text-muted-foreground"
                  }`}
                >
                  {name}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      {ended ? (
        <button
          type="button"
          aria-label={m.replayLabel}
          onClick={() => {
            onReplay();
            playRef.current?.focus();
          }}
          className={`${focus} inline-flex size-11 shrink-0 cursor-pointer touch-manipulation items-center justify-center gap-1.5 rounded-full bg-muted text-xs font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground min-[480px]:h-11 min-[480px]:w-auto min-[480px]:px-3 min-[961px]:h-8`}
        >
          <RotateCcw aria-hidden className="size-4" />
          <span className="hidden min-[480px]:inline">{m.replay}</span>
        </button>
      ) : null}
    </div>
  );
}
