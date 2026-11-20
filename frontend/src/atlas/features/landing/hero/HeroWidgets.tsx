import type { CSSProperties, ReactNode } from "react";

import {
  AreaChart,
  BarChart,
  BlockMap,
  BubbleChart,
  DonutChart,
  GaugeChart,
  HeatGrid,
  HorizontalBars,
  LineChart,
  PieChart,
  RadarChart,
  StackedBars,
  TextLines,
} from "./HeroCharts";
import styles from "./hero.module.css";

// The hero illustration: textless tiles whose only message is their shape and size (third, half or
// full of a page row). The whole set is decorative, so every tile is aria-hidden and there is
// nothing to focus. Tiles are listed in single-page reading order.
const SIZE_THIRD = "third";
const SIZE_HALF = "half";
const SIZE_FULL = "full";

type Size = typeof SIZE_THIRD | typeof SIZE_HALF | typeof SIZE_FULL;

const HANDLE_POSITIONS = [
  "start-0 top-0",
  "start-1/2 top-0 -translate-x-1/2",
  "end-0 top-0",
  "end-0 top-1/2 -translate-y-1/2",
  "end-0 bottom-0",
  "start-1/2 bottom-0 -translate-x-1/2",
  "start-0 bottom-0",
  "start-0 top-1/2 -translate-y-1/2",
];

function Tile({
  className,
  size,
  handles,
  index,
  children,
}: {
  className: string;
  size: Size;
  handles?: boolean;
  index: number;
  children: ReactNode;
}) {
  return (
    <div
      aria-hidden
      data-size={size}
      className={`${styles.widget} ${className}`}
      style={{ "--i": index } as CSSProperties}
    >
      {handles ? (
        <div className={styles.handles}>
          {HANDLE_POSITIONS.map((position) => (
            <i
              key={position}
              className={`absolute size-2 rounded-[1.5px] border-[1.5px] border-primary bg-card ${position}`}
            />
          ))}
        </div>
      ) : null}
      {children}
    </div>
  );
}

export function HeroWidgets() {
  return (
    <>
      <Tile index={0} className={styles.wText} size={SIZE_FULL}><TextLines size="full" /></Tile>
      <Tile index={1} className={styles.wBar} size={SIZE_THIRD} handles><BarChart /></Tile>
      <Tile index={2} className={styles.wPie} size={SIZE_THIRD}><PieChart /></Tile>
      <Tile index={3} className={styles.wGauge} size={SIZE_THIRD}><GaugeChart /></Tile>
      <Tile index={4} className={styles.wLine} size={SIZE_HALF}><LineChart /></Tile>
      <Tile index={5} className={styles.wStack} size={SIZE_HALF}><StackedBars /></Tile>
      <Tile index={6} className={styles.wDonut} size={SIZE_THIRD}><DonutChart /></Tile>
      <Tile index={7} className={styles.wScatter} size={SIZE_THIRD}><BubbleChart /></Tile>
      <Tile index={8} className={styles.wHbar} size={SIZE_THIRD}><HorizontalBars /></Tile>
      <Tile index={9} className={styles.wArea} size={SIZE_HALF}><AreaChart /></Tile>
      <Tile index={10} className={styles.wTextB} size={SIZE_HALF}><TextLines size="half" /></Tile>
      <Tile index={11} className={styles.wRadar} size={SIZE_THIRD}><RadarChart /></Tile>
      <Tile index={12} className={styles.wHeat} size={SIZE_THIRD}><HeatGrid /></Tile>
      <Tile index={13} className={styles.wTree} size={SIZE_THIRD}><BlockMap /></Tile>
    </>
  );
}
