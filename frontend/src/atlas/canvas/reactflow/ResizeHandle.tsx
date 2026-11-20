// The drag-to-resize handle on a widget's right edge (a pointer shortcut). Presentational: it only
// reports a live preview and a committed size; the canvas owns the preview state and the hook owns
// the store (R-27). It lives in `canvas/reactflow` and is added around the output of `renderWidget`
// by the canvas, so the shell and the registry never know about it (R-29).
//
// Keyboard and screen readers: the handle is aria-hidden and not focusable. The Size control in the
// properties panel and in the widget edit form is the accessible path (R-17, R-21).

import { useEffect, useRef, type PointerEvent } from "react";
import { useReactFlow } from "@xyflow/react";

import { WIDGET_SIZES, WIDGET_WIDTH, type WidgetSize } from "@/atlas/domain/widget";

import styles from "./canvas.module.css";

export interface ResizePreview {
  id: string;
  /** The width the widget is drawn at while dragging, in canvas units. */
  width: number;
  /** The size it will snap to on release. */
  size: WidgetSize;
}

const MIN_WIDTH = WIDGET_WIDTH.third;
const MAX_WIDTH = WIDGET_WIDTH.full;

function nearestSize(width: number): WidgetSize {
  let best: WidgetSize = WIDGET_SIZES[0];
  for (const size of WIDGET_SIZES) {
    if (Math.abs(WIDGET_WIDTH[size] - width) < Math.abs(WIDGET_WIDTH[best] - width)) best = size;
  }
  return best;
}

interface Drag {
  pointerId: number;
  startX: number;
  startWidth: number;
  zoom: number;
  /** The size the latest move snapped to (read on release, not from render state). */
  snap: WidgetSize;
  stopKeys: () => void;
}

export function ResizeHandle({
  widgetId,
  size,
  active,
  preview,
  labels,
  onPreview,
  onCommit,
}: {
  widgetId: string;
  size: WidgetSize;
  /** The widget is selected: the handle stays visible (hover also shows it). */
  active: boolean;
  /** The live preview of THIS widget, or null when it is not being dragged. */
  preview: ResizePreview | null;
  labels: Record<WidgetSize, string>;
  onPreview: (preview: ResizePreview | null) => void;
  onCommit: (id: string, size: WidgetSize) => void;
}) {
  const { getZoom } = useReactFlow();
  const drag = useRef<Drag | null>(null);
  const element = useRef<HTMLDivElement>(null);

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

  const finish = (commit: boolean, snap: WidgetSize) => {
    const current = drag.current;
    if (!current) return;
    current.stopKeys();
    drag.current = null;
    if (element.current?.hasPointerCapture(current.pointerId)) {
      element.current.releasePointerCapture(current.pointerId);
    }
    onPreview(null);
    if (commit && snap !== size) onCommit(widgetId, snap);
  };

  const handleDown = (event: PointerEvent<HTMLDivElement>) => {
    // Primary button, mouse, pen or touch. Never start a node drag or a pan.
    if (event.button !== 0 || drag.current) return;
    event.stopPropagation();
    event.preventDefault();
    const target = event.currentTarget;
    target.setPointerCapture(event.pointerId);
    // Escape cancels the drag and restores the old size.
    const onKey = (key: KeyboardEvent) => {
      if (key.key !== "Escape") return;
      key.stopPropagation();
      key.preventDefault();
      finish(false, size);
    };
    window.addEventListener("keydown", onKey, true);
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startWidth: WIDGET_WIDTH[size],
      // Screen pixels to canvas units. Read once: wheel zoom mid-drag is not supported.
      zoom: getZoom() || 1,
      snap: size,
      stopKeys: () => window.removeEventListener("keydown", onKey, true),
    };
    onPreview({ id: widgetId, width: WIDGET_WIDTH[size], size });
  };

  const handleMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current || event.pointerId !== current.pointerId) return;
    const raw = current.startWidth + (event.clientX - current.startX) / current.zoom;
    const width = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, raw));
    current.snap = nearestSize(width);
    onPreview({ id: widgetId, width, size: current.snap });
  };

  const handleUp = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current || event.pointerId !== current.pointerId) return;
    event.stopPropagation();
    finish(true, current.snap);
  };

  const handleCancel = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current && event.pointerId === drag.current.pointerId) finish(false, size);
  };

  return (
    <>
      {preview ? (
        <>
          {/* The size it will snap to: an outline, not just a colour (the pill names it, R-20). */}
          <div
            aria-hidden
            className={styles.ghost}
            style={{ width: WIDGET_WIDTH[preview.size] }}
          />
          <div aria-hidden className={styles.pill}>
            {labels[preview.size]}
          </div>
        </>
      ) : null}
      {/* aria-hidden and not focusable: a pointer shortcut. nodrag and nopan keep React Flow from
          starting a node drag or a pan from it. */}
      <div
        ref={element}
        aria-hidden
        tabIndex={-1}
        data-resize-handle={widgetId}
        data-active={active || preview !== null}
        data-dragging={preview !== null}
        className={`nodrag nopan ${styles.handle}`}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleCancel}
      >
        <span className={styles.grip} />
      </div>
    </>
  );
}
