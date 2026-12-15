// The only file that imports React Flow (R-28).

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type ReactNode,
} from "react";
import {
  Background,
  ReactFlow,
  ViewportPortal,
  useReactFlow,
  type Node,
  type NodeChangeset,
  type NodeProps,
  type OnNodeDrag,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

import { alignmentGuides, dropPlan, type PageFrame, type PlaceholderFrame } from "@/atlas/domain/layout";
import {
  WIDGET_HEIGHT,
  WIDGET_WIDTH,
  isWidgetKind,
  type Point,
  widgetHeight,
  widgetWidth,
  type WidgetSize,
} from "@/atlas/domain/widget";
import { WIDGET_DRAG_MIME, type CanvasProps } from "@/atlas/canvas/types";
import { AlignmentGuides } from "@/atlas/canvas/AlignmentGuides";

import styles from "./canvas.module.css";
import { ResizeHandle, type ResizeDimensions, type ResizePreview } from "./ResizeHandle";
import { FIT_PADDING } from "./fit";

// `resize` is absent when the widget has no handle (no `onResize`, or it is being edited).
interface WidgetNodeData extends Record<string, unknown> {
  content: ReactNode;
  resize?: {
    widgetId: string;
    width: number;
    height: number;
    active: boolean;
    labels: Record<WidgetSize, string>;
    onPreview: (preview: ResizePreview | null) => void;
    onCommit: (id: string, dimensions: ResizeDimensions) => void;
  };
  /** The live resize preview, only on the widget being dragged. */
  preview: ResizePreview | null;
}
type WidgetFlowNode = Node<WidgetNodeData, "widget">;
type PageFlowNode = Node<
  { content: ReactNode; leaving: boolean; selected: boolean; onSelect?: () => void },
  "page"
>;
type SlotFlowNode = Node<{ content: ReactNode }, "slot">;
type FlowNode = WidgetFlowNode | PageFlowNode | SlotFlowNode;

// The handle is added here, around the output of `renderWidget`, so the shell and the registry
// stay unaware of it (R-29).
function WidgetNode({ data }: NodeProps<WidgetFlowNode>) {
  const { resize, preview } = data;
  return (
    <>
      {data.content}
      {resize ? <ResizeHandle {...resize} preview={preview} /> : null}
    </>
  );
}

// A report page: a frame behind the widgets with a visible bounding outline. A click on the frame (its
// empty area, border or header) selects the whole page. The frame is aria-hidden and not focusable,
// so this is a pointer path; the outline panel (R-17) is the keyboard and screen reader path. A drag
// that panned the canvas ends over the frame too, so a click after a move of more than a few pixels
// is not a selection.
function PageNode({ data }: NodeProps<PageFlowNode>) {
  const down = useRef<{ x: number; y: number } | null>(null);
  return (
    <div
      className={styles.sheet}
      data-leaving={data.leaving}
      data-selected={data.selected}
      onPointerDown={(event) => {
        down.current = { x: event.clientX, y: event.clientY };
      }}
      onClick={(event) => {
        const start = down.current;
        down.current = null;
        if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 4) return;
        data.onSelect?.();
      }}
    >
      {data.content}
    </div>
  );
}

// An empty slot of the active page layout: decorative, like a page frame (the node below is
// aria-hidden, not focusable, selectable or draggable).
function SlotNode({ data }: NodeProps<SlotFlowNode>) {
  return <div className={styles.slot}>{data.content}</div>;
}

// Defined once, outside the component, so React Flow does not see a new object on every render.
const nodeTypes = { widget: WidgetNode, page: PageNode, slot: SlotNode };

// PROPOSED values (R-35). The glide is 0.7s in CSS; this window is slightly longer so the
// transition attribute stays on until the last widget has arrived.
const TRANSITION_WINDOW_MS = 900;
const FIT_DELAY_MS = 60;
const FIT_DURATION_MS = 500;
// PROPOSED (R-35): wait for the side panes' width transition (300ms) before fitting.
const REFIT_DELAY_MS = 340;
const REVEAL_DURATION_MS = 300;
const REVEAL_DELAY_MS = 120; // PROPOSED (R-35)
const REVEAL_PADDING = 0.2;
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const NO_PAGES: PageFrame[] = [];
const NO_SLOTS: PlaceholderFrame[] = [];

function Canvas({
  widgets,
  selectedId,
  ariaLabel,
  renderWidget,
  onSelect,
  onMove,
  onDropWidget,
  onPlace,
  onSectionDrop,
  sectionAt,
  guidePositions,
  onResize,
  onResizePreview,
  canResize,
  sizeLabels,
  mode = "freeform",
  positions,
  pages,
  renderPage,
  selectedPage = null,
  onSelectPage,
  orientation = "landscape",
  placeholders = NO_SLOTS,
  renderPlaceholder,
  reveal,
  refitKey,
}: CanvasProps) {
  const { screenToFlowPosition, fitView, getZoom } = useReactFlow();
  const freeform = mode === "freeform";

  // The live width while a resize handle is dragged. Only this changes per pointer move; the widget
  // content is not rebuilt for it (see `baseNodes` and `nodes`).
  const [preview, setPreviewState] = useState<ResizePreview | null>(null);
  // The caller hears about the live size too, so it can push the other widgets aside.
  const setPreview = useCallback(
    (next: ResizePreview | null) => {
      setPreviewState(next);
      onResizePreview?.(next);
    },
    [onResizePreview]
  );

  // Report modes: where the dragged widget is right now (it follows the pointer; the layout does not
  // change until the drop).
  const [drag, setDrag] = useState<{ id: string; position: Point } | null>(null);

  // The controlled flow needs the measured size of each node, or React Flow keeps it hidden.
  const [measured, setMeasured] = useState<
    Record<string, { width: number; height: number }>
  >({});

  // A mode change opens a short transition window and asks for a fit to the content. Detected
  // while rendering (the documented "adjust state on prop change" pattern), not in an effect.
  const [previousMode, setPreviousMode] = useState(mode);
  const [transitioning, setTransitioning] = useState(false);
  const [fitTick, setFitTick] = useState(0);
  if (mode !== previousMode) {
    setPreviousMode(mode);
    setTransitioning(true);
    setFitTick((tick) => tick + 1);
  }

  // The last pages that were drawn, so the sheets can fade out when going back to freeform.
  const [lastPages, setLastPages] = useState<PageFrame[]>([]);
  const currentPages = pages ?? NO_PAGES;
  if (currentPages.length > 0 && currentPages !== lastPages) {
    setLastPages(currentPages);
  }
  const leaving = currentPages.length === 0;
  const shownPages = leaving ? (transitioning ? lastPages : NO_PAGES) : currentPages;

  useEffect(() => {
    if (fitTick === 0) return;
    // Reduced motion: no animated viewport, no glide (the CSS also makes both near-instant).
    const reduced = window.matchMedia(REDUCED_MOTION_QUERY).matches;
    const fitTimer = window.setTimeout(() => {
      void fitView({
        duration: reduced ? 0 : FIT_DURATION_MS,
        padding: FIT_PADDING,
      });
    }, FIT_DELAY_MS);
    const endTimer = window.setTimeout(
      () => setTransitioning(false),
      TRANSITION_WINDOW_MS
    );
    return () => {
      window.clearTimeout(fitTimer);
      window.clearTimeout(endTimer);
    };
  }, [fitTick, fitView]);

  // The space around the canvas changed (a pane opened or closed): fit the content again once the
  // width has settled. Skipped at mount.
  const lastRefit = useRef(refitKey);
  useEffect(() => {
    if (refitKey === lastRefit.current) return;
    lastRefit.current = refitKey;
    const reduced = window.matchMedia(REDUCED_MOTION_QUERY).matches;
    const timer = window.setTimeout(() => {
      void fitView({ duration: reduced ? 0 : FIT_DURATION_MS, padding: FIT_PADDING });
    }, REFIT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [refitKey, fitView]);

  // Reveal request from the outline: centre on that widget, never zoom in (the current zoom is the
  // ceiling; a widget larger than the view zooms out just enough). Instant under reduced motion.
  // The request present at mount is treated as already handled.
  const handledReveal = useRef(reveal?.tick ?? 0);
  const revealId = reveal?.id;
  const revealTick = reveal?.tick ?? 0;
  useEffect(() => {
    if (!revealId || revealTick === handledReveal.current) return;
    // A short delay: fitView skips nodes that are not measured yet, and a widget added in the same
    // action (a page template) is not measured on the first frame. The request is marked handled
    // inside the timer, so a re-run reschedules it instead of losing it.
    const timer = window.setTimeout(() => {
      handledReveal.current = revealTick;
      const reduced = window.matchMedia(REDUCED_MOTION_QUERY).matches;
      void fitView({
        nodes: [{ id: revealId }],
        duration: reduced ? 0 : REVEAL_DURATION_MS,
        padding: REVEAL_PADDING,
        maxZoom: getZoom(),
      });
    }, REVEAL_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [revealId, revealTick, fitView, getZoom]);

  const baseNodes = useMemo<FlowNode[]>(() => {
    const pageNodes: PageFlowNode[] = shownPages.map((page) => ({
      id: page.id,
      type: "page",
      position: page.origin,
      data: {
        content: renderPage?.(page) ?? null,
        leaving,
        selected: page.index === selectedPage,
        onSelect: onSelectPage ? () => onSelectPage(page.index) : undefined,
      },
      style: { width: page.size.width, height: page.size.height },
      measured: { width: page.size.width, height: page.size.height },
      draggable: false,
      selectable: false,
      focusable: false,
      deletable: false,
      connectable: false,
      zIndex: 0,
      className: styles.pageNode,
      ariaRole: "presentation",
      domAttributes: { "aria-hidden": true },
    }));
    // Empty slots sit above the page frames and below the widgets, and never take the pointer.
    const slotNodes: SlotFlowNode[] = placeholders.map((slot) => {
      const width = WIDGET_WIDTH[slot.size];
      return {
        id: slot.id,
        type: "slot",
        position: slot.position,
        data: { content: renderPlaceholder?.(slot) ?? null },
        style: { width, height: WIDGET_HEIGHT },
        measured: { width, height: WIDGET_HEIGHT },
        draggable: false,
        selectable: false,
        focusable: false,
        deletable: false,
        connectable: false,
        zIndex: 0,
        className: styles.slotNode,
        ariaRole: "presentation",
        domAttributes: { "aria-hidden": true },
      };
    });
    const widgetNodes: WidgetFlowNode[] = widgets.map((widget) => ({
      id: widget.id,
      type: "widget",
      position:
        drag?.id === widget.id ? drag.position : (positions?.[widget.id] ?? widget.position),
      data: {
        content: renderWidget(widget, widget.id === selectedId),
        preview: null,
        resize:
          onResize && sizeLabels && (canResize?.(widget) ?? true)
            ? {
                widgetId: widget.id,
                width: widgetWidth(widget),
                height: widgetHeight(widget),
                active: widget.id === selectedId,
                labels: sizeLabels,
                onPreview: setPreview,
                onCommit: onResize,
              }
            : undefined,
      },
      selected: widget.id === selectedId,
      style: { width: widgetWidth(widget), height: widgetHeight(widget) },
      measured: measured[widget.id],
      zIndex: drag?.id === widget.id ? 3 : 1,
    }));
    return [...pageNodes, ...slotNodes, ...widgetNodes];
  }, [
    shownPages,
    leaving,
    renderPage,
    selectedPage,
    onSelectPage,
    placeholders,
    renderPlaceholder,
    widgets,
    positions,
    selectedId,
    renderWidget,
    measured,
    onResize,
    canResize,
    sizeLabels,
    drag,
    setPreview,
  ]);

  // While dragging, only the dragged node changes: its width and height follow the pointer.
  const nodes = useMemo<FlowNode[]>(() => {
    if (!preview) return baseNodes;
    return baseNodes.map((node) =>
      node.type === "widget" && node.id === preview.id
        ? ({
            ...node,
            style: { width: preview.width, height: preview.height },
            data: { ...node.data, preview },
            // Only the widget under the pointer follows it without a glide; the pushed ones glide.
            className: styles.resizingNode,
          } as FlowNode)
        : node
    );
  }, [baseNodes, preview]);

  const handleNodesChange = useCallback(
    (changes: NodeChangeset<FlowNode>) => {
      for (const change of changes) {
        if (change.type === "dimensions" && change.dimensions) {
          const { width, height } = change.dimensions;
          setMeasured((current) => {
            const previous = current[change.id];
            if (previous?.width === width && previous?.height === height) {
              return current;
            }
            return { ...current, [change.id]: { width, height } };
          });
        } else if (change.type === "position" && change.position) {
          // Layout is derived in the report modes, so a position change there is never stored: the
          // widget only follows the pointer until the drop.
          if (freeform) onMove(change.id, change.position);
          else if (change.dragging) setDrag({ id: change.id, position: change.position });
        } else if (change.type === "select" && change.selected) {
          onSelect(change.id);
        }
      }
    },
    [freeform, onMove, onSelect]
  );

  const planFor = useCallback((id: string, position: Point) => {
    if (freeform || !positions) return null;
    return dropPlan(widgets, { mode, orientation, pages: pages ?? NO_PAGES, positions }, id, position);
  }, [freeform, widgets, positions, mode, orientation, pages]);
  const plan = useMemo(() => drag && planFor(drag.id, drag.position), [drag, planFor]);

  const handleNodeDragStop = useCallback<OnNodeDrag<FlowNode>>((event, node) => {
    if (!freeform && node.type === "widget") {
      const pointer = "changedTouches" in event ? event.changedTouches[0] : event;
      const point = pointer ? screenToFlowPosition({ x: pointer.clientX, y: pointer.clientY }) : node.position;
      if (!onSectionDrop?.(node.id, point)) onPlace?.(node.id, planFor(node.id, node.position));
    }
    setDrag(null);
  }, [freeform, onPlace, onSectionDrop, planFor, screenToFlowPosition]);

  const sectionRect = drag && (() => {
    const widget = widgets.find(({ id }) => id === drag.id);
    if (!widget) return undefined;
    const id = sectionAt?.({ x: drag.position.x + widgetWidth(widget) / 2, y: drag.position.y + widgetHeight(widget) / 2 }, widget.id);
    const target = widgets.find((item) => item.id === id);
    const position = id ? positions?.[id] : undefined;
    return target && position ? { ...position, width: widgetWidth(target), height: widgetHeight(target) } : undefined;
  })();

  const guides = preview && (() => {
    const start = guidePositions?.[preview.id] ?? positions?.[preview.id] ?? widgets.find(({ id }) => id === preview.id)?.position;
    if (!start) return [];
    const references = widgets.flatMap((widget) => {
      if (widget.id === preview.id || widget.hidden) return [];
      const position = guidePositions?.[widget.id] ?? positions?.[widget.id] ?? widget.position;
      return [{ ...position, width: widgetWidth(widget), height: widgetHeight(widget) }];
    });
    for (const page of pages ?? []) references.push({ ...page.origin, width: page.size.width, height: page.size.height });
    return alignmentGuides({ ...start, width: preview.width, height: preview.height }, references, 6 / getZoom());
  })();

  const handleDragOver = useCallback((event: DragEvent) => {
    if (event.dataTransfer.types.includes(WIDGET_DRAG_MIME)) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
    }
  }, []);

  const handleDrop = useCallback(
    (event: DragEvent) => {
      const point = screenToFlowPosition({ x: event.clientX, y: event.clientY });
      const kind = event.dataTransfer.getData(WIDGET_DRAG_MIME);
      if (!isWidgetKind(kind)) return;
      event.preventDefault();
      onDropWidget(
        kind,
        point
      );
    },
    [onDropWidget, screenToFlowPosition]
  );

  const dropRect = sectionRect || plan?.rect;

  return (
    <ReactFlow
      aria-label={ariaLabel}
      className={styles.flow}
      // No glide while a widget is dragged in a report mode: it would lag behind the pointer.
      data-transition={(!freeform && !drag) || transitioning || preview !== null}
      data-resizing={preview !== null}
      nodes={nodes}
      edges={[]}
      nodeTypes={nodeTypes}
      onNodesChange={handleNodesChange}
      onPaneClick={() => onSelect(null)}
      // A transition on the dragged node would lag behind the pointer.
      onNodeDragStart={() => setTransitioning(false)}
      onNodeDragStop={handleNodeDragStop}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      nodesDraggable={freeform || onPlace !== undefined}
      defaultViewport={{ x: 40, y: 40, zoom: 0.75 }}
      minZoom={0.2}
      maxZoom={2}
      panOnScroll={!freeform}
      zoomOnScroll={freeform}
      // The Delete key stays off: delete is a button on the widget and in the outline, with Undo (R-10).
      deleteKeyCode={null}
    >
      {dropRect ? (
        // The preview of the drop. Decorative.
        <ViewportPortal>
          <div
            aria-hidden
            className={styles.dropGhost}
            style={{
              transform: `translate(${dropRect.x}px, ${dropRect.y}px)`,
              width: dropRect.width,
              height: dropRect.height,
            }}
          />
        </ViewportPortal>
      ) : null}
      {guides?.length ? <ViewportPortal><AlignmentGuides guides={guides} /></ViewportPortal> : null}
      <Background gap={20} size={1.15} />
    </ReactFlow>
  );
}

// The screen provides the React Flow context (see `CanvasProvider`), so controls outside the canvas
// can zoom it.
export function ReactFlowCanvas(props: CanvasProps) {
  return <Canvas {...props} />;
}
