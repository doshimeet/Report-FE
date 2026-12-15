import type { CSSProperties, ReactNode } from "react";

import { BarChart, DonutChart, LineChart, TextLines } from "./HeroCharts";
import { DatasetMark, EngineMark, PdfIcon, EntityLogo } from "./HeroMarks";
import styles from "./hero.module.css";

// The four storyboard scenes that have their own layer: sources, engine, download, result. (The
// widgets and pages scenes reuse the tile layer.) Each layer is always mounted so scenes can
// cross-fade; the hook bumps `run` when a scene is entered, and the inner content is keyed by it,
// so every entry replays the scene's CSS animation from its first frame. All of it is decorative
// and aria-hidden, except the logo image (its alt text names it).
// Two compositions: a landscape one on a 1000 by 560 box (961px and wider) and a portrait one on a
// 100 by 133 cqw stage (below 961px, a 3:4 stage). The HTML parts are the same elements placed by
// CSS; the two SVG overlays (engine lines, result line) are drawn twice, one per composition, with
// the unused one display:none. SVG coordinates are integers.

interface SceneProps {
  active: boolean;
  run: number;
  /** Scene length in ms, from the hook. The CSS timelines are percentages of it. */
  ms: number;
}

function Layer({ active, run, ms, className, children }: SceneProps & { className: string; children: ReactNode }) {
  return (
    <div
      data-active={active ? "true" : undefined}
      className={`${styles.layer} ${className}`}
      style={{ "--scene-ms": `${ms}ms` } as CSSProperties}
    >
      <div key={run} className={styles.comp}>
        {children}
      </div>
    </div>
  );
}

// ---- 1. Sources: the logo and the dataset mark stay apart (side by side on the landscape stage, one
// above the other on the portrait stage). Pulses flow from each into the engine mark, which fades
// in between them; then the two marks dim and shrink back while the engine mark grows to take the
// centre. The marks never overlap. SVG coordinates are integers (lines end 4 units short of a mark).
function SourcePulses() {
  const lines = (d: string[], className: string, widths: [number, number]) =>
    d.map((path, index) => (
      <g key={index} className={styles.s1Pulse}>
        <path d={path} fill="none" strokeWidth={widths[0]} className={`${styles.s1Line} stroke-border`} />
        <path d={path} fill="none" strokeWidth={widths[1]} strokeLinecap="round" className={`${styles.s1Flow} ${className}`} />
      </g>
    ));
  return (
    <>
      <svg aria-hidden focusable={false} viewBox="0 0 1000 560" className={`${styles.s2Lines} ${styles.onWide}`}>
        {lines(["M304,280 H384", "M696,280 H616"], "stroke-primary", [2, 5])}
      </svg>
      <svg aria-hidden focusable={false} viewBox="0 0 400 533" className={`${styles.s2Lines} ${styles.onTall} ${styles.tall}`}>
        {lines(["M200,148 V194", "M200,384 V338"], "stroke-primary", [3, 6])}
      </svg>
    </>
  );
}

export function SourcesScene(props: SceneProps) {
  return (
    <Layer {...props} className={styles.layerSources}>
      <SourcePulses />
      <div className={`${styles.bare} ${styles.s1Left}`}>
        <EntityLogo />
      </div>
      <div aria-hidden className={`${styles.node} ${styles.s1Right}`}>
        <div className="size-full p-[14%]">
          <DatasetMark />
        </div>
      </div>
      <span aria-hidden className={styles.s1Burst} />
      <div aria-hidden className={`${styles.node} ${styles.s1Engine}`}>
        <div className="size-full p-[12%]">
          <EngineMark />
        </div>
      </div>
    </Layer>
  );
}

// ---- 2. Development Data Workbench: sources flow into a glowing hub, charts start to appear.
const SOURCE_DOTS = [
  { x: 60, y: 70 },
  { x: 150, y: 160 },
  { x: 40, y: 250 },
  { x: 140, y: 340 },
  { x: 60, y: 440 },
  { x: 160, y: 510 },
];
const SOURCE_FILLS = ["fill-chart-1", "fill-chart-3", "fill-chart-4", "fill-chart-6", "fill-chart-2", "fill-chart-5"];
const OUT_TARGETS = [123, 280, 442];

// Portrait composition (viewBox 400 by 533): six sources on an arc across the top fan down into the
// hub, three lines leave the hub for the three charts in a row below it.
const TALL_DOTS = [
  { x: 40, y: 90 },
  { x: 95, y: 52 },
  { x: 150, y: 32 },
  { x: 250, y: 32 },
  { x: 305, y: 52 },
  { x: 360, y: 90 },
];
const TALL_OUT_X = [70, 200, 330];

function EngineLinesWide() {
  return (
    <svg aria-hidden focusable={false} viewBox="0 0 1000 560" className={`${styles.s2Lines} ${styles.onWide}`}>
      {SOURCE_DOTS.map((dot, index) => {
        const d = `M${dot.x},${dot.y} C290,${dot.y} 300,280 424,280`;
        return (
          <g key={index} style={{ "--i": index } as CSSProperties}>
            <path d={d} fill="none" strokeWidth={2} className={`${styles.s2Line} stroke-border`} />
            <path d={d} fill="none" strokeWidth={5} strokeLinecap="round" className={`${styles.s2Flow} stroke-primary`} />
            <circle cx={dot.x} cy={dot.y} r={11} className={`${styles.s2Dot} ${SOURCE_FILLS[index]} stroke-card`} strokeWidth={3} />
          </g>
        );
      })}
      {OUT_TARGETS.map((y, index) => {
        const d = `M576,280 C630,280 630,${y} 676,${y}`;
        return (
          <g key={index} style={{ "--i": index } as CSSProperties}>
            <path d={d} fill="none" strokeWidth={2} className={`${styles.s2OutLine} stroke-border`} />
            <path d={d} fill="none" strokeWidth={5} strokeLinecap="round" className={`${styles.s2OutFlow} stroke-chart-2`} />
          </g>
        );
      })}
    </svg>
  );
}

function EngineLinesTall() {
  return (
    <svg aria-hidden focusable={false} viewBox="0 0 400 533" className={`${styles.s2Lines} ${styles.onTall} ${styles.tall}`}>
      {TALL_DOTS.map((dot, index) => {
        const d = `M${dot.x},${dot.y} C${dot.x},150 200,132 200,190`;
        return (
          <g key={index} style={{ "--i": index } as CSSProperties}>
            <path d={d} fill="none" strokeWidth={3} className={`${styles.s2Line} stroke-border`} />
            <path d={d} fill="none" strokeWidth={6} strokeLinecap="round" className={`${styles.s2Flow} stroke-primary`} />
            <circle cx={dot.x} cy={dot.y} r={9} className={`${styles.s2Dot} ${SOURCE_FILLS[index]} stroke-card`} strokeWidth={3} />
          </g>
        );
      })}
      {TALL_OUT_X.map((x, index) => {
        const d = `M200,292 C200,326 ${x},326 ${x},358`;
        return (
          <g key={index} style={{ "--i": index } as CSSProperties}>
            <path d={d} fill="none" strokeWidth={3} className={`${styles.s2OutLine} stroke-border`} />
            <path d={d} fill="none" strokeWidth={6} strokeLinecap="round" className={`${styles.s2OutFlow} stroke-chart-2`} />
          </g>
        );
      })}
    </svg>
  );
}

export function EngineScene(props: SceneProps) {
  return (
    <Layer {...props} className={styles.layerEngine}>
      <EngineLinesWide />
      <EngineLinesTall />
      <span className={styles.s2Glow} />
      <div className={`${styles.node} ${styles.s2Hub}`}>
        <div className="size-full p-[12%]">
          <EngineMark />
        </div>
      </div>
      <div className={`${styles.s2Chart} ${styles.s2ChartA}`}>
        <div className={styles.s2Reveal}>
          <BarChart />
        </div>
      </div>
      <div className={`${styles.s2Chart} ${styles.s2ChartB}`}>
        <div className={styles.s2Reveal}>
          <LineChart />
        </div>
      </div>
      <div className={`${styles.s2Chart} ${styles.s2ChartC}`}>
        <div className={styles.s2Reveal}>
          <DonutChart />
        </div>
      </div>
    </Layer>
  );
}

// ---- 5. Download: the collapsed pages become a PDF icon that drops into a tray with a progress
// ring that ends in a check mark. (The pages collapse in the tile layer, driven by data-scene.)
export function DownloadScene(props: SceneProps) {
  return (
    <Layer {...props} className={styles.layerDownload}>
      <div className={styles.s5Pdf}>
        <PdfIcon />
      </div>
      <div className={styles.s5Tray}>
        <svg aria-hidden focusable={false} viewBox="0 0 100 100" className="block size-full">
          <circle cx={50} cy={50} r={44} strokeWidth={4} className="fill-card stroke-border" />
          <circle
            cx={50}
            cy={50}
            r={44}
            fill="none"
            strokeWidth={5}
            strokeLinecap="round"
            transform="rotate(-90 50 50)"
            className={`${styles.s5Ring} stroke-primary`}
          />
          <path
            d="M50,28 V56 M38,46 L50,58 L62,46"
            fill="none"
            strokeWidth={5}
            strokeLinecap="round"
            strokeLinejoin="round"
            className={`${styles.s5Arrow} stroke-accent-foreground`}
          />
          <path
            d="M33,52 L46,65 L68,38"
            fill="none"
            strokeWidth={6}
            strokeLinecap="round"
            strokeLinejoin="round"
            className={`${styles.s5Check} stroke-success`}
          />
        </svg>
      </div>
      <span className={styles.s5Base} />
    </Layer>
  );
}

// ---- 6. Result: engine mark and the finished multi-page report, joined by a line. Resting state.
function ReportPage({ index }: { index: number }) {
  return (
    <div
      className={styles.s6Page}
      style={{ "--k": index } as CSSProperties}
    >
      <div className="flex h-full flex-col gap-[7%] p-[7%]">
        <div className="flex items-center justify-between gap-2">
          <i className="block h-[5px] w-2/5 rounded-full bg-accent-foreground/30" />
          <i className="block h-[5px] w-[14%] rounded-full bg-border" />
        </div>
        {index === 0 ? (
          <>
            <div className="h-[16%]">
              <TextLines size="full" />
            </div>
            <div className="grid h-[28%] grid-cols-2 gap-[6%]">
              <BarChart />
              <DonutChart />
            </div>
            <div className="h-[24%]">
              <LineChart />
            </div>
          </>
        ) : (
          <>
            <i className="block h-[16%] rounded-md bg-muted" />
            <i className="block h-[28%] rounded-md bg-muted" />
            <i className="block h-[24%] rounded-md bg-muted" />
          </>
        )}
      </div>
    </div>
  );
}

export function ResultScene(props: SceneProps) {
  return (
    <Layer {...props} className={styles.layerResult}>
      <div aria-hidden className={`${styles.node} ${styles.s6Engine}`}>
        <div className="size-full p-[12%]">
          <EngineMark />
        </div>
      </div>
      <svg aria-hidden focusable={false} viewBox="0 0 1000 560" className={`${styles.s2Lines} ${styles.onWide}`}>
        <path d="M338,280 H552" fill="none" strokeWidth={3} className={`${styles.s6Line} stroke-primary`} />
        <path d="M338,280 H552" fill="none" strokeWidth={5} strokeLinecap="round" className={`${styles.s6Flow} stroke-chart-2`} />
        <circle cx={338} cy={280} r={7} className={`${styles.s6End} fill-primary stroke-card`} strokeWidth={3} />
        <circle cx={552} cy={280} r={7} className={`${styles.s6End} fill-primary stroke-card`} strokeWidth={3} />
      </svg>
      <svg aria-hidden focusable={false} viewBox="0 0 400 533" className={`${styles.s2Lines} ${styles.onTall} ${styles.tall}`}>
        <path d="M200,172 V256" fill="none" strokeWidth={4} className={`${styles.s6Line} stroke-primary`} />
        <path d="M200,172 V256" fill="none" strokeWidth={6} strokeLinecap="round" className={`${styles.s6Flow} stroke-chart-2`} />
        <circle cx={200} cy={172} r={8} className={`${styles.s6End} fill-primary stroke-card`} strokeWidth={3} />
        <circle cx={200} cy={256} r={8} className={`${styles.s6End} fill-primary stroke-card`} strokeWidth={3} />
      </svg>
      <div aria-hidden className={styles.s6Pages}>
        {[2, 1, 0].map((index) => (
          <ReportPage key={index} index={index} />
        ))}
        <svg focusable={false} viewBox="0 0 40 40" className={styles.s6Done}>
          <circle cx={20} cy={20} r={18} className="fill-success stroke-card" strokeWidth={3} />
          <path d="M12,21 L18,27 L29,14" fill="none" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" className="stroke-card" />
        </svg>
      </div>
    </Layer>
  );
}
