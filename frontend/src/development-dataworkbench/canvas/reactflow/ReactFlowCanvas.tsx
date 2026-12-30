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
  ReactFlow,
  ViewportPortal,
  useReactFlow,
  type Node,
  type NodeChangeset,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

import { dropPlan, type PageFrame, type PlaceholderFrame } from "@/development-dataworkbench/domain/layout";
import {
  WIDGET_HEIGHT,
  WIDGET_WIDTH,
  isWidgetKind,
  type Point,
  fitsContent,
  minWidgetHeight,
  widgetHeight,
  widgetWidth,
  type WidgetSize,
} from "@/development-dataworkbench/domain/widget";
import { WIDGET_DRAG_MIME, type CanvasProps } from "@/development-dataworkbench/canvas/types";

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
    lowest: number;
    widthOnly: boolean;
    active: boolean;
    labels: Record<WidgetSize, string>;
    onPreview: (preview: ResizePreview | null) => void;
    onCommit: (id: string, dimensions: ResizeDimensions) => void;
    limits: CanvasProps["resizeLimits"];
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
// After a reveal, new pages do not zoom the canvas out again for this long: the widgets take their height meanwhile.
const REVEAL_HOLD_MS = 1500;
// The others stay without a glide this long after a widget arrives, while the new ones take their height.
const ARRIVAL_MS = 250;
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const NO_PAGES: PageFrame[] = [];
const NO_SLOTS: PlaceholderFrame[] = [];
const NO_IDS: readonly string[] = [];

function Canvas({
  widgets,
  selectedId,
  ariaLabel,
  renderWidget,
  onSelect,
  onMove,
  onDropWidget,
  onReorder,
  onResize,
  onResizePreview,
  resizeLimits,
  canResize,
  sizeLabels,
  mode = "freeform",
  positions,
  pages,
  renderPage,
  selectedPage = null,
  typingPage = null,
  onSelectPage,
  placeholders = NO_SLOTS,
  renderPlaceholder,
  reveal,
  refitKey,
  pageCount,
  arrivingIds = NO_IDS,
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

  // Widgets from elsewhere have just come in. Found while drawing, so the others never start to glide.
  const [placed, setPlaced] = useState(widgets);
  const [arriving, setArriving] = useState(false);
  if (widgets !== placed) {
    setPlaced(widgets);
    const isNew = ({ id }: { id: string }) => arrivingIds.includes(id) && !placed.some((widget) => widget.id === id);
    if (widgets.some(isNew)) setArriving(true);
  }
  useEffect(() => {
    if (!arriving) return;
    const timer = window.setTimeout(() => setArriving(false), ARRIVAL_MS);
    return () => window.clearTimeout(timer);
  }, [arriving]);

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
  // width has settled. Skipped at mount. New pages do the same, but never against a reveal: zooming out to all pages
  // and then in to one widget was seen as a flicker (owner request 2026-12-28).
  const lastRefit = useRef({ refitKey, pageCount, space: false });
  const lastReveal = useRef(-Infinity);
  useEffect(() => {
    const last = lastRefit.current;
    if (refitKey === last.refitKey && pageCount === last.pageCount) return;
    // Kept until the canvas has fitted, as another change can start the wait again.
    const space = last.space || refitKey !== last.refitKey;
    lastRefit.current = { refitKey, pageCount, space };
    const reduced = window.matchMedia(REDUCED_MOTION_QUERY).matches;
    const timer = window.setTimeout(() => {
      lastRefit.current.space = false;
      if (!space && performance.now() - lastReveal.current < REVEAL_HOLD_MS) return;
      void fitView({ duration: reduced ? 0 : FIT_DURATION_MS, padding: FIT_PADDING });
    }, REFIT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [refitKey, pageCount, fitView]);

  // Reveal request from the outline: centre on that widget, never zoom in (the current zoom is the
  // ceiling; a widget larger than the view zooms out just enough). Instant under reduced motion.
  // The request present at mount is treated as already handled.
  const handledReveal = useRef(reveal?.tick ?? 0);
  const revealId = reveal?.id;
  const revealTick = reveal?.tick ?? 0;
  useEffect(() => {
    if (!revealId || revealTick === handledReveal.current) return;
    lastReveal.current = performance.now();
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
        // Straight there: the default path zooms out and in again on the way.
        interpolate: "linear",
      });
    }, REVEAL_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [revealId, revealTick, fitView, getZoom]);

  // What each widget shows, kept apart from where it is: a drag moves the nodes many times a second, and with the
  // same content React draws no widget again (owner request 2026-12-23).
  const widgetData = useMemo<WidgetFlowNode["data"][]>(
    () =>
      widgets.map((widget) => ({
        content: renderWidget(widget, widget.id === selectedId),
        preview: null,
        resize:
          onResize && sizeLabels && (canResize?.(widget) ?? true)
            ? {
                widgetId: widget.id,
                width: widgetWidth(widget),
                height: widgetHeight(widget),
                lowest: minWidgetHeight(widget),
                widthOnly: fitsContent(widget),
                active: widget.id === selectedId,
                labels: sizeLabels,
                onPreview: setPreview,
                onCommit: onResize,
                limits: resizeLimits,
              }
            : undefined,
      })),
    [widgets, selectedId, renderWidget, onResize, sizeLabels, canResize, setPreview, resizeLimits]
  );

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
      domAttributes: { "aria-hidden": page.index === typingPage ? undefined : true },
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
    const widgetNodes: WidgetFlowNode[] = widgets.map((widget, at) => ({
      id: widget.id,
      type: "widget",
      position:
        drag?.id === widget.id ? drag.position : (positions?.[widget.id] ?? widget.position),
      data: widgetData[at],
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
    typingPage,
    onSelectPage,
    placeholders,
    renderPlaceholder,
    widgets,
    widgetData,
    positions,
    selectedId,
    measured,
    drag,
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

  // Where a drop would put the widget right now, shown as an insertion line.
  const plan = useMemo(() => {
    if (!drag || freeform || !positions) return null;
    return dropPlan(
      widgets,
      { pages: pages ?? NO_PAGES, positions },
      drag.id,
      drag.position
    );
  }, [drag, freeform, widgets, positions, pages]);

  const handleNodeDragStop = useCallback(() => {
    // The plan was worked out from the last pointer move; the layout then moves every widget to its
    // place, the dragged one included (back where it was when nothing changed).
    if (drag && plan && onReorder) onReorder(drag.id, plan);
    setDrag(null);
  }, [drag, plan, onReorder]);

  const handleDragOver = useCallback((event: DragEvent) => {
    if (event.dataTransfer.types.includes(WIDGET_DRAG_MIME)) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
    }
  }, []);

  const handleDrop = useCallback(
    (event: DragEvent) => {
      const kind = event.dataTransfer.getData(WIDGET_DRAG_MIME);
      if (!isWidgetKind(kind)) return;
      event.preventDefault();
      onDropWidget(
        kind,
        screenToFlowPosition({ x: event.clientX, y: event.clientY })
      );
    },
    [onDropWidget, screenToFlowPosition]
  );

  return (
    <ReactFlow
      aria-label={ariaLabel}
      className={styles.flow}
      // No glide while a widget is dragged in a report mode: it would lag behind the pointer.
      data-transition={(!freeform && !drag && !arriving) || transitioning || preview !== null}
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
      // In the report modes a drag reorders (see `onReorder`); without it dragging is off there.
      nodesDraggable={freeform || onReorder !== undefined}
      defaultViewport={{ x: 40, y: 40, zoom: 0.75 }}
      minZoom={0.2}
      maxZoom={2}
      // The Delete key stays off: delete is a button on the widget and in the outline, with Undo (R-10).
      deleteKeyCode={null}
    >
      {plan ? (
        // The preview of the drop. Decorative.
        <ViewportPortal>
            <div
              aria-hidden
              className={styles.dropBar}
              style={{
                transform: `translate(${plan.bar.x - 2}px, ${plan.bar.y}px)`,
                height: plan.bar.height,
              }}
            />
        </ViewportPortal>
      ) : null}
    </ReactFlow>
  );
}

// The screen provides the React Flow context (see `CanvasProvider`), so controls outside the canvas
// can zoom it.
export function ReactFlowCanvas(props: CanvasProps) {
  return <Canvas {...props} />;
}
