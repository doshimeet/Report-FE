"use client";

import { Check } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

import { ACCESS_2024 } from "@/development-dataworkbench/domain/electricity-access";
import { WidgetDrawing, type ThumbnailSlot } from "@/development-dataworkbench/features/editor/PageThumbnail";
import { useRevealOnce } from "@/development-dataworkbench/features/shell/use-reveal";
import { messages } from "@/development-dataworkbench/platform/messages";

import styles from "./export-files.module.css";

const m = messages.landing.files;
const LATEST = `${ACCESS_2024[0].value}%`;

// Each file is drawn on a sheet of 240 by 180, so all four are the same size.
const at = (x: number, y: number, w: number, h: number): CSSProperties => ({
  left: `${(x / 240) * 100}%`,
  top: `${(y / 180) * 100}%`,
  width: `${(w / 240) * 100}%`,
  height: `${(h / 180) * 100}%`,
});

type Area = readonly [x: number, y: number, w: number, h: number];

function Chart({ type: kind, area }: { type: ThumbnailSlot["type"]; area: Area }) {
  return <div style={at(...area)}><WidgetDrawing type={kind} w={area[2]} h={area[3]} className={styles.drawing} /></div>;
}

function Words({ x, y, size, children, tone = "var(--ink-heading)", weight = 700 }: { x: number; y: number; size: number; children: string; tone?: string; weight?: number }) {
  return <span className={styles.words} style={{ left: `${(x / 240) * 100}%`, top: `${(y / 180) * 100}%`, fontSize: `${(size / 240) * 100}cqw`, color: tone, fontWeight: weight }}>{children}</span>;
}

const Lines = ({ x, y, widths }: { x: number; y: number; widths: readonly number[] }) =>
  widths.map((w, i) => <i key={i} className={styles.line} style={at(x, y + i * 7, w, 2.6)} />);

// The same product in each format, as the program that opens it would show it.
function Pdf() {
  return (
    <>
      <div className={styles.sheet} style={at(112, 22, 104, 170)} />
      <Chart type="pie" area={[147, 32, 60, 66]} />
      <Lines x={147} y={106} widths={[60, 60, 38]} />
      <div className={styles.sheet} style={at(24, 14, 116, 178)} />
      <Words x={35} y={25} size={9.5}>{m.product}</Words>
      <Lines x={35} y={42} widths={[94, 70]} />
      <Chart type="area" area={[35, 60, 94, 62]} />
      <Lines x={35} y={132} widths={[94, 94, 94, 52]} />
    </>
  );
}

function Word() {
  return (
    <>
      <div className={styles.ribbon} style={at(0, 0, 240, 24)} />
      {[12, 26, 40, 62, 90, 104].map((x) => <i key={x} className={styles.tool} style={at(x, 8, x === 62 ? 20 : 8, 8)} />)}
      <div className={styles.sheet} style={at(28, 34, 184, 160)} />
      <Words x={44} y={46} size={11}>{m.product}</Words>
      <Lines x={44} y={68} widths={[66, 66, 66, 66, 66, 42]} />
      <i className={styles.caret} style={at(89, 101, 1.2, 8)} />
      <Chart type="line" area={[120, 66, 78, 54]} />
      <Lines x={44} y={130} widths={[154, 154, 154, 154, 90]} />
    </>
  );
}

function PowerPoint() {
  return (
    <>
      <div className={styles.ribbon} style={at(0, 0, 58, 180)} />
      {[14, 54, 94, 134].map((y, i) => (
        <div key={y} className={styles.thumb} data-on={i === 0 || undefined} style={at(10, y, 38, 28)}>
          <i style={{ height: `${[62, 34, 48, 22][i]}%` }} />
        </div>
      ))}
      <div className={styles.sheet} style={at(70, 22, 158, 104)} />
      <Words x={82} y={32} size={24} tone="var(--primary)">{LATEST}</Words>
      <Words x={82} y={63} size={7} tone="var(--ink-muted)" weight={400}>{m.claim}</Words>
      <Chart type="pie" area={[156, 28, 64, 84]} />
      <Lines x={82} y={84} widths={[62, 62, 40]} />
      <Lines x={70} y={142} widths={[158, 120]} />
    </>
  );
}

function Html() {
  return (
    <>
      <div className={styles.ribbon} style={at(0, 0, 240, 22)} />
      {[10, 19, 28].map((x) => <i key={x} className={styles.dot} style={{ ...at(x, 8.5, 5, 5) }} />)}
      <i className={styles.address} style={at(46, 5.5, 180, 11)} />
      <div className={styles.sheetFlat} style={at(0, 22, 240, 158)} />
      <div className={styles.banner} style={at(0, 22, 240, 50)} />
      <Words x={16} y={33} size={13} tone="#ffffff">{m.product}</Words>
      <Words x={16} y={52} size={7.5} tone="#dce8f3" weight={400}>{`${LATEST} ${m.claim}`}</Words>
      <Chart type="area" area={[16, 84, 122, 82]} />
      <Chart type="bar" area={[152, 84, 74, 82]} />
    </>
  );
}

const FILES: readonly { format: keyof typeof m.formats; picture: ReactNode }[] = [
  { format: "pdf", picture: <Pdf /> },
  { format: "word", picture: <Word /> },
  { format: "slides", picture: <PowerPoint /> },
  { format: "html", picture: <Html /> },
];

// One finished product becomes four files (owner request 2026-12-24): they start as one stack in the
// middle, move out to their places and are ticked off. All are the same size.
export function ExportFiles({ className }: { className: string }) {
  const { ref, state } = useRevealOnce<HTMLUListElement>();
  return (
    <ul ref={ref} className={`${styles.files} ${className}`} data-state={state}>
      {FILES.map(({ format, picture }, i) => (
        <li key={format} style={{ "--i": i, "--x": i % 2 ? -1 : 1, "--y": i < 2 ? 1 : -1, "--turn": `${[-7, 5, -3, 0][i]}deg` } as CSSProperties}>
          <div aria-hidden className={styles.file}>{picture}</div>
          <p><span>{m.formats[format]}</span><b aria-hidden><Check /></b></p>
        </li>
      ))}
    </ul>
  );
}
