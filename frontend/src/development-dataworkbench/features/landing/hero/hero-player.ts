// Storyboard player for the landing hero: plain TypeScript, no React. It owns the scene index, the
// timers and the pause clock, and reports every change through `emit`. Scenes are driven from state
// (the stage carries data-scene), never from one long timeline, so any scene can be entered at any
// time and replays from its first frame.

import { messages } from "@/development-dataworkbench/platform/messages";

export type HeroMode = "freeform" | "single" | "multi";
export type CursorPhase = "hidden" | "visible" | "clicking";

export interface CursorState {
  phase: CursorPhase;
  x: number;
  y: number;
  /** True while the cursor is being placed at its start point (no glide). */
  instant: boolean;
  /** Pill text: the label of the dock item being clicked. */
  label: string;
}

export const SCENE_IDS = ["sources", "engine", "widgets", "pages", "download", "result"] as const;
export type SceneId = (typeof SCENE_IDS)[number];
export const SCENE_COUNT = SCENE_IDS.length;
export const LAST_SCENE = SCENE_COUNT - 1;

// Scene lengths in ms (PROPOSED, R-35). The brief asks for about 4 to 6 s per scene; "pages" is
// longer because the cursor clicks twice. After the last scene the storyboard rests (ended).
export const SCENE_MS: Record<SceneId, number> = {
  sources: 5200,
  engine: 5000,
  widgets: 4200,
  pages: 7200,
  download: 5400,
  result: 4000,
};

// Cursor timeline inside the "pages" scene (PROPOSED, R-35), ms from the scene start: glide to
// "Single-Page Report", click, morph to single, glide to "Multi-Page Report", click, morph to
// multi, cursor hides. Same offsets as the earlier single-scene hero.
const PAGES_MS = {
  glideSingle: 1300,
  clickSingle: 2100,
  morphSingle: 2350,
  glideMulti: 4600,
  clickMulti: 5400,
  morphMulti: 5650,
  hide: 6600,
} as const;

const labels: Record<HeroMode, string> = {
  freeform: messages.landing.hero.modeFreeform,
  single: messages.landing.hero.modeSingle,
  multi: messages.landing.hero.modeMulti,
};

export interface HeroState {
  scene: number;
  playing: boolean;
  /** True once the last scene has finished (the storyboard then stays on the last scene). */
  ended: boolean;
  mode: HeroMode;
  /** Per-scene entry counters. A scene layer is keyed by its counter, so entering replays it. */
  runs: number[];
  /** Counter for the tile layer (widgets, pages and the collapse in download). */
  tileRun: number;
  cursor: CursorState;
  pressedItem: HeroMode | null;
  announcement: string;
}

export const HIDDEN_CURSOR: CursorState = { phase: "hidden", x: 0, y: 0, instant: true, label: "" };

export const INITIAL_STATE: HeroState = {
  scene: 0,
  playing: false,
  ended: false,
  mode: "freeform",
  runs: SCENE_IDS.map(() => 0),
  tileRun: 0,
  cursor: HIDDEN_CURSOR,
  pressedItem: null,
  announcement: "",
};

export interface PlayerEnv {
  emit: (patch: Partial<HeroState>) => void;
  getStage: () => HTMLElement | null;
  getDockItem: (mode: HeroMode) => HTMLElement | null;
}

export function createHeroPlayer(env: PlayerEnv) {
  let scene = 0;
  let mode: HeroMode = "freeform";
  let playing = false;
  let ended = false;
  let reduced = false;
  // Pause clock: `elapsed` is the scene time at the last start or pause, `startedAt` the wall clock
  // of the last start. Pausing stores the new elapsed time and clears every timer.
  let elapsed = 0;
  let startedAt = 0;
  let tileRun = 0;
  const runs = SCENE_IDS.map(() => 0);
  let cursor: CursorState = HIDDEN_CURSOR;
  let timers: number[] = [];

  const clear = () => {
    timers.forEach((id) => window.clearTimeout(id));
    timers = [];
  };
  const later = (ms: number, run: () => void) => {
    timers.push(window.setTimeout(run, Math.max(ms, 0)));
  };

  const setCursor = (next: CursorState) => {
    cursor = next;
    env.emit({ cursor });
  };
  const setMode = (next: HeroMode) => {
    mode = next;
    env.emit({ mode });
  };

  // Offsets inside a scene. Only "pages" has any.
  const sceneEvents = (index: number): { at: number; run: () => void }[] => {
    if (SCENE_IDS[index] !== "pages") return [];
    const stage = env.getStage();
    const glideTo = (target: HeroMode) => () => {
      const item = env.getDockItem(target);
      if (!item || !stage) return;
      const stageRect = stage.getBoundingClientRect();
      const rect = item.getBoundingClientRect();
      setCursor({
        phase: "visible",
        x: Math.round(rect.left - stageRect.left + rect.width * 0.5),
        y: Math.round(rect.top - stageRect.top + rect.height * 0.5),
        instant: false,
        label: labels[target],
      });
    };
    const click = (target: HeroMode) => () => {
      setCursor({ ...cursor, phase: "clicking" });
      env.emit({ pressedItem: target });
    };
    const morph = (target: HeroMode) => () => {
      env.emit({ pressedItem: null });
      setCursor({ ...cursor, phase: "visible" });
      setMode(target);
    };
    const t = PAGES_MS;
    return [
      { at: t.glideSingle, run: glideTo("single") },
      { at: t.clickSingle, run: click("single") },
      { at: t.morphSingle, run: morph("single") },
      { at: t.glideMulti, run: glideTo("multi") },
      { at: t.clickMulti, run: click("multi") },
      { at: t.morphMulti, run: morph("multi") },
      { at: t.hide, run: () => setCursor({ ...cursor, phase: "hidden" }) },
    ];
  };

  const finish = () => {
    clear();
    playing = false;
    ended = true;
    env.emit({ playing, ended });
  };

  // Run the timers of the current scene from `from` ms. Events already passed are skipped, so
  // resuming after a pause continues where it stopped.
  const schedule = (from: number) => {
    clear();
    startedAt = performance.now();
    elapsed = from;
    sceneEvents(scene).forEach((event) => {
      if (event.at > from) later(event.at - from, event.run);
    });
    later(SCENE_MS[SCENE_IDS[scene]] - from, () => {
      if (scene < LAST_SCENE) enter(scene + 1, true, true);
      else finish();
    });
  };

  const enter = (index: number, play: boolean, announce: boolean): void => {
    clear();
    const previous = scene;
    scene = index;
    runs[index] += 1;
    // The tile layer carries on from "widgets" to "pages" and from "pages" to "download", so the
    // layout morph and the collapse continue without a restart. Every other entry resets it.
    const continues = index === previous + 1 && (index === 3 || index === 4);
    if (!continues) tileRun += 1;
    const id = SCENE_IDS[index];
    // Reduced motion shows the "pages" scene as its end state (the multi-page layout), because the
    // cursor choreography does not run while paused.
    mode = id === "download" || (id === "pages" && reduced) ? "multi" : "freeform";
    const stage = env.getStage();
    cursor =
      id === "pages" && stage
        ? {
            phase: "hidden",
            x: Math.round(stage.clientWidth * 0.78),
            y: Math.round(stage.clientHeight * 0.76),
            instant: true,
            label: "",
          }
        : HIDDEN_CURSOR;
    playing = play;
    ended = false;
    elapsed = 0;
    env.emit({
      scene,
      playing,
      ended,
      mode,
      runs: [...runs],
      tileRun,
      cursor,
      pressedItem: null,
      ...(announce
        ? {
            announcement: messages.landing.hero.sceneAnnouncement(
              messages.landing.hero.sceneNames[index],
              index + 1,
              SCENE_COUNT,
            ),
          }
        : {}),
    });
    if (play) schedule(0);
  };

  // Navigation (previous, next, jump, Knowledge Engine button, replay) always starts the target
  // scene from its first frame, and plays it, except under reduced motion, where it stays paused.
  const goTo = (index: number) => {
    const clamped = Math.min(Math.max(index, 0), LAST_SCENE);
    enter(clamped, !reduced, true);
  };

  const pause = () => {
    if (!playing) return;
    elapsed += performance.now() - startedAt;
    clear();
    playing = false;
    env.emit({ playing });
  };

  const toggle = () => {
    if (playing) {
      pause();
    } else if (ended) {
      goTo(0);
    } else {
      playing = true;
      env.emit({ playing });
      schedule(elapsed);
    }
  };

  return {
    /** Called once after mount: autoplay once, unless reduced motion (then paused on scene 1). */
    start: () => enter(0, !reduced, false),
    dispose: clear,
    setReduced: (value: boolean) => {
      reduced = value;
    },
    next: () => goTo(scene + 1),
    previous: () => goTo(scene - 1),
    goTo,
    showEngine: () => goTo(1),
    replay: () => goTo(0),
    pause,
    toggle,
  };
}

export type HeroPlayer = ReturnType<typeof createHeroPlayer>;
