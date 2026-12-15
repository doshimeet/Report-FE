"use client";

import { HeroChrome } from "./hero/HeroChrome";
import { HeroController } from "./hero/HeroController";
import { HeroCursor } from "./hero/HeroCursor";
import { HeroDock } from "./hero/HeroDock";
import { HeroMap } from "./hero/HeroMap";
import { HeroFocalCard } from "./hero/HeroFocalCard";
import { SCENE_IDS, SCENE_MS } from "./hero/hero-player";
import {
  DownloadScene,
  EngineScene,
  ResultScene,
  SourcesScene,
} from "./hero/HeroScenes";
import { HeroHub, HeroPageBar, HeroSheets } from "./hero/HeroSheets";
import { HeroWidgets } from "./hero/HeroWidgets";
import styles from "./hero/hero.module.css";
import { useHero } from "./hero/use-hero";

// Landing hero: a six-scene storyboard (sources, Development Data Workbench, widgets, pages, download,
// result) in a sample window, with a music-player controller under the stage. The headline, body,
// search and links sit in a dark band above the window so they stay visible and usable in every scene. The stage
// is decorative and textless (the logo image carries alt text); the controller holds the only
// visible scene names. The same storyboard, player and controller run at every width: the stage is
// landscape from 961px and a portrait 3:4 stage (re-laid-out scenes, container query units) below.
export function LandingHero() {
  const {
    scene,
    playing,
    ended,
    mode,
    runs,
    tileRun,
    cursor,
    pressedItem,
    announcement,
    stageRef,
    dockItemRefs,
    onPrevious,
    onNext,
    onGoTo,
    onToggle,
    onReplay,
    onShowEngine,
  } = useHero();
  const sceneId = SCENE_IDS[scene];
  const tilesActive =
    sceneId === "widgets" || sceneId === "pages" || sceneId === "download";
  const sceneProps = (index: number) => ({
    active: scene === index,
    run: runs[index],
    ms: SCENE_MS[SCENE_IDS[index]],
  });
  return (
    <section aria-labelledby="landing-hero-title" className={styles.root}>
      <div className={styles.band}>
        <div className="mx-auto max-w-[75rem] px-4 sm:px-6">
          <HeroFocalCard onShowEngine={onShowEngine} />
        </div>
      </div>
      <div
        className={`${styles.content} mx-auto max-w-[75rem] px-4 pb-6 sm:px-6 sm:pb-14`}
      >
        <div className={`${styles.windowWrap} enter-zoom [animation-delay:0.2s]`}>
          <div className={styles.window}>
            <HeroChrome />
            <div
              ref={stageRef}
              data-scene={sceneId}
              data-mode={mode}
              data-playing={playing ? "true" : "false"}
              className={styles.stage}
            >
              {/* The dotted map stays inside the workspace window, behind the scenes. */}
              <div aria-hidden className={styles.bg}>
                <HeroMap className={styles.map} />
              </div>
              <SourcesScene {...sceneProps(0)} />
              <EngineScene {...sceneProps(1)} />
              <div
                key={tileRun}
                data-active={tilesActive ? "true" : undefined}
                className={styles.tilesLayer}
              >
                <HeroSheets />
                <HeroPageBar />
                <HeroHub />
                <HeroWidgets />
              </div>
              <DownloadScene {...sceneProps(4)} />
              <ResultScene {...sceneProps(5)} />
              <HeroCursor cursor={cursor} />
              <HeroDock
                mode={mode}
                pressedItem={pressedItem}
                itemRefs={dockItemRefs}
              />
            </div>
            <HeroController
              scene={scene}
              playing={playing}
              ended={ended}
              onPrevious={onPrevious}
              onNext={onNext}
              onGoTo={onGoTo}
              onToggle={onToggle}
              onReplay={onReplay}
            />
          </div>
        </div>
        <div role="status" aria-live="polite" className="sr-only">
          {announcement}
        </div>
      </div>
    </section>
  );
}
