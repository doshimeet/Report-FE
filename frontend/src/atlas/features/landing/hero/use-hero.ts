import { useCallback, useEffect, useRef, useState } from "react";

import {
  createHeroPlayer,
  INITIAL_STATE,
  type HeroMode,
  type HeroPlayer,
  type HeroState,
} from "./hero-player";

export type { CursorPhase, CursorState, HeroMode, SceneId } from "./hero-player";
export { SCENE_COUNT, SCENE_IDS, SCENE_MS } from "./hero-player";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

// The one hook for the hero (R-27). It wires the storyboard player (hero-player.ts) to React state
// and to the reduced-motion query: autoplay is skipped under reduced motion (the storyboard then
// starts paused on scene 1). The storyboard runs at every width; the layout (landscape stage above
// 960px, portrait stage below) is pure CSS.
export function useHero() {
  const [state, setState] = useState<HeroState>(INITIAL_STATE);
  const stageRef = useRef<HTMLDivElement>(null);
  const dockItemRefs = useRef<Partial<Record<HeroMode, HTMLElement | null>>>({});
  const playerRef = useRef<HeroPlayer | null>(null);

  // The player is created in the effect (it reads the stage and dock refs). React 19 strict mode
  // runs the effect twice: the cleanup clears every timer, and a new player starts fresh.
  useEffect(() => {
    const player = createHeroPlayer({
      emit: (patch) => setState((current) => ({ ...current, ...patch })),
      getStage: () => stageRef.current,
      getDockItem: (mode) => dockItemRefs.current[mode] ?? null,
    });
    playerRef.current = player;
    const reduced = window.matchMedia(REDUCED_MOTION_QUERY);
    player.setReduced(reduced.matches);
    const onReduced = () => player.setReduced(reduced.matches);
    reduced.addEventListener("change", onReduced);
    // Deferred one tick so the effect body does not set state synchronously.
    const start = window.setTimeout(() => player.start(), 0);
    return () => {
      window.clearTimeout(start);
      reduced.removeEventListener("change", onReduced);
      player.dispose();
      playerRef.current = null;
    };
  }, []);

  const onPrevious = useCallback(() => playerRef.current?.previous(), []);
  const onNext = useCallback(() => playerRef.current?.next(), []);
  const onGoTo = useCallback((index: number) => playerRef.current?.goTo(index), []);
  const onToggle = useCallback(() => playerRef.current?.toggle(), []);
  const onReplay = useCallback(() => playerRef.current?.replay(), []);
  const onShowEngine = useCallback(() => playerRef.current?.showEngine(), []);

  return {
    ...state,
    stageRef,
    dockItemRefs,
    onPrevious,
    onNext,
    onGoTo,
    onToggle,
    onReplay,
    onShowEngine,
  };
}
