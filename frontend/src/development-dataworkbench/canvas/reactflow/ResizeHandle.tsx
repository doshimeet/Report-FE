// The drag-to-resize handles on a widget (a pointer shortcut): the right and left edges change the
// width, the bottom edge the height, and the bottom-right corner both (the diagonal). The widget never
// leaves its page: the canvas gives the largest size from where it is, and the drag stops there (owner
// request 2026-12-12). The left handle shows only when there is a widget before it on its row. Presentational: it
// only reports a live preview and a committed size; the canvas owns the preview state and the hook
// owns the store (R-27). It lives in `canvas/reactflow` and is added around the output of
// `renderWidget` by the canvas, so the shell and the registry never know about it (R-29).
//
// The size is free between the limits in `domain/widget.ts`, with a light snap to the three preset
// widths and the default height. Keyboard and screen readers: the handles are aria-hidden and not
// focusable. The Size control and the Width and Height fields in the properties panel are the
// accessible path (R-17, R-21).

import { useEffect, useRef, type PointerEvent } from "react";
import { useReactFlow } from "@xyflow/react";

import type { ResizeEdge } from "@/development-dataworkbench/domain/layout";
import {
  WIDGET_HEIGHT,
  WIDGET_SIZES,
  WIDGET_WIDTH,
  snapDimensions,
  type WidgetSize,
} from "@/development-dataworkbench/domain/widget";

import styles from "./canvas.module.css";

export interface ResizePreview {
  id: string;
  /** The size the widget is drawn at while dragging, in canvas units. */
  width: number;
  height: number;
  edge: ResizeEdge;
}

export interface ResizeDimensions {
  width: number;
  height: number;
  edge: ResizeEdge;
}

type Size = Pick<ResizeDimensions, "width" | "height">;
type Axis = "e" | "w" | "s" | "se";
const edgeOf = (axis: Axis): ResizeEdge => (axis === "w" ? "w" : "e");

interface Drag {
  pointerId: number;
  axis: Axis;
  startX: number;
  startY: number;
  startWidth: number;
  startHeight: number;
  /** The largest size from where the widget is. */
  limits: Size | null;
  zoom: number;
  /** The size the latest move reached (read on release, not from render state). */
  latest: ResizeDimensions;
  stopKeys: () => void;
}

// The pill names a preset when the size is exactly one, and shows the numbers otherwise.
function pillText(labels: Record<WidgetSize, string>, { width, height }: Size): string {
  const preset = WIDGET_SIZES.find((size) => WIDGET_WIDTH[size] === width);
  return preset && height === WIDGET_HEIGHT ? labels[preset] : `${width} × ${height}`;
}

const AXES: { axis: Axis; className: string }[] = [
  { axis: "e", className: styles.handle },
  { axis: "w", className: `${styles.handle} ${styles.handleW}` },
  { axis: "s", className: styles.handleS },
  { axis: "se", className: styles.handleSE },
];

export function ResizeHandle({
  widgetId,
  width,
  height,
  lowest,
  widthOnly = false,
  active,
  preview,
  labels,
  onPreview,
  onCommit,
  limits,
}: {
  widgetId: string;
  /** The current size, in canvas units. */
  width: number;
  height: number;
  /** The lowest it can be made. */
  lowest: number;
  /** Its height follows its content, so only the sides can be pulled. */
  widthOnly?: boolean;
  /** The widget is selected: the handles stay visible (hover also shows them). */
  active: boolean;
  /** The live preview of THIS widget, or null when it is not being dragged. */
  preview: ResizePreview | null;
  labels: Record<WidgetSize, string>;
  onPreview: (preview: ResizePreview | null) => void;
  onCommit: (id: string, dimensions: ResizeDimensions) => void;
  limits?: (id: string, edge: ResizeEdge) => Size | null;
}) {
  const { getZoom } = useReactFlow();
  const drag = useRef<Drag | null>(null);
  const elements = useRef<Partial<Record<Axis, HTMLDivElement | null>>>({});

  // If the widget goes away mid-drag (deleted, or edit started), drop the preview.
  useEffect(
    () => () => {
      if (drag.current) {
        drag.current.stopKeys();
        drag.current = null;
        onPreview(null);
      }
    },
    [onPreview]
  );

  const finish = (commit: boolean) => {
    const current = drag.current;
    if (!current) return;
    current.stopKeys();
    drag.current = null;
    const element = elements.current[current.axis];
    if (element?.hasPointerCapture(current.pointerId)) {
      element.releasePointerCapture(current.pointerId);
    }
    onPreview(null);
    const { width: nextWidth, height: nextHeight } = current.latest;
    if (commit && (nextWidth !== width || nextHeight !== height)) {
      onCommit(widgetId, current.latest);
    }
  };

  const handleDown = (axis: Axis) => (event: PointerEvent<HTMLDivElement>) => {
    // Primary button, mouse, pen or touch. Never start a node drag or a pan.
    if (event.button !== 0 || drag.current) return;
    event.stopPropagation();
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    // Escape cancels the drag and restores the old size.
    const onKey = (key: KeyboardEvent) => {
      if (key.key !== "Escape") return;
      key.stopPropagation();
      key.preventDefault();
      finish(false);
    };
    window.addEventListener("keydown", onKey, true);
    drag.current = {
      pointerId: event.pointerId,
      axis,
      startX: event.clientX,
      startY: event.clientY,
      startWidth: width,
      startHeight: height,
      // Screen pixels to canvas units. Read once: wheel zoom mid-drag is not supported.
      zoom: getZoom() || 1,
      limits: limits?.(widgetId, edgeOf(axis)) ?? null,
      latest: { width, height, edge: edgeOf(axis) },
      stopKeys: () => window.removeEventListener("keydown", onKey, true),
    };
    onPreview({ id: widgetId, width, height, edge: edgeOf(axis) });
  };

  const handleMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current || event.pointerId !== current.pointerId) return;
    const dx = (event.clientX - current.startX) / current.zoom;
    const dy = (event.clientY - current.startY) / current.zoom;
    const { axis } = current;
    const snapped = snapDimensions(
      axis === "s" ? current.startWidth : current.startWidth + (axis === "w" ? -dx : dx),
      axis === "e" || axis === "w" ? current.startHeight : current.startHeight + dy,
      lowest
    );
    // An edge that is not pulled keeps its size exactly, and no edge passes the page.
    const next: ResizeDimensions = {
      width: axis === "s" ? current.startWidth : Math.min(snapped.width, current.limits?.width ?? Infinity),
      height:
        axis === "e" || axis === "w"
          ? current.startHeight
          : Math.min(snapped.height, current.limits?.height ?? Infinity),
      edge: edgeOf(axis),
    };
    current.latest = next;
    onPreview({ id: widgetId, ...next });
  };

  const handleUp = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current || event.pointerId !== current.pointerId) return;
    event.stopPropagation();
    finish(true);
  };

  const handleCancel = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current && event.pointerId === drag.current.pointerId) finish(false);
  };

  return (
    <>
      {preview ? (
        <>
          {/* The outline of the size it will have: an outline, not just a colour (the pill names it, R-20). */}
          <div aria-hidden className={styles.ghost} />
          <div aria-hidden className={styles.pill}>
            {pillText(labels, preview)}
          </div>
        </>
      ) : null}
      {/* aria-hidden and not focusable: a pointer shortcut. nodrag and nopan keep React Flow from
          starting a node drag or a pan from it. */}
      {AXES.filter(({ axis }) => !(widthOnly && (axis === "s" || axis === "se"))).filter(({ axis }) => axis !== "w" || (limits?.(widgetId, "w") ?? null) !== null).map(({ axis, className }) => (
        <div
          key={axis}
          ref={(node) => {
            elements.current[axis] = node;
          }}
          aria-hidden
          tabIndex={-1}
          data-resize-handle={widgetId}
          data-axis={axis}
          data-active={active || preview !== null}
          data-dragging={preview !== null}
          className={`nodrag nopan ${className}`}
          onPointerDown={handleDown(axis)}
          onPointerMove={handleMove}
          onPointerUp={handleUp}
          onPointerCancel={handleCancel}
        >
          <span className={styles.grip} />
        </div>
      ))}
    </>
  );
}
