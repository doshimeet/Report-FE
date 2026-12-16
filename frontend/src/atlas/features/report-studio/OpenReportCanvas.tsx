import { useEffect, useRef, useState, type DragEvent } from "react";
import { Expand, File, Hand, Layers, LayoutPanelTop, Minus, MousePointer2, Plus, Type } from "lucide-react";
import {
  Background, NodeResizer, Panel, ReactFlow, ReactFlowProvider, ViewportPortal, useReactFlow,
  type Node as FlowNode, type NodeProps, type OnNodeDrag,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

import { AlignmentGuides } from "@/atlas/canvas/AlignmentGuides";
import { alignmentGuides, type AlignmentGuide } from "@/atlas/domain/layout";
import type { CanvasBox, DocumentLayout } from "@/atlas/services/report-document";
import type { ApiReport, ApiWidget, TextContent } from "@/atlas/services/types";

import { canvasItems, clampBox, dropTarget, insertBox, type CanvasItem, type CanvasTarget } from "./canvas-geometry";
import { appearanceStyle, usesSeparateText, type DragItem } from "./layout";
import { RichTextEditor } from "./RichTextEditor";
import { IconButton, StudioButton } from "./StudioChrome";
import { WidgetContent, type WidgetSurface } from "./WidgetContent";
import styles from "./studio.module.css";

interface CanvasEditing {
  selected: string[];
  select: (id: string | null, multiple?: boolean) => void;
  drag: DragItem | null;
  drop: (target: CanvasTarget) => void;
  move: (id: string, target: CanvasTarget) => void;
  resize: (id: string, box: CanvasBox) => void;
  editText: (id: string, text: TextContent) => void;
  retry: (id: string) => void;
  insert: () => void;
  running: Set<string>;
}

interface CanvasProps {
  report: ApiReport;
  layout: DocumentLayout;
  widgets: Map<string, ApiWidget>;
  editing?: CanvasEditing;
  selectedView?: string | null;
  focus?: { id: string; revision: number } | null;
  overview?: boolean;
  surface?: Exclude<WidgetSurface, "document">;
  sources?: Record<string, { label: string; url: string }[]>;
}

type CanvasNode = FlowNode<{
  item: CanvasItem; widget?: ApiWidget; selected: boolean; drop: boolean; editable: boolean; editingText: boolean;
  report: ApiReport; sources?: { label: string; url: string }[]; running?: boolean; showName: boolean; surface: WidgetSurface;
  previewSize: (box: CanvasBox) => void; commitSize: (box: CanvasBox) => void;
  editText: (value: TextContent) => void; startText: () => void; stopText: () => void; retry?: () => void;
}, "report-widget">;

function CanvasNodeView({ data }: NodeProps<CanvasNode>) {
  const { item, widget, selected, editable, editingText, report, sources, showName } = data;
  const appearance = item.appearance;
  const frame = item.type !== "widget";
  const Icon = item.type === "page" ? File : item.type === "group" ? Layers : LayoutPanelTop;
  const showTitle = !usesSeparateText(widget) && (appearance?.show_title ?? widget?.type !== "narrative");
  const initial = widget?.type === "narrative" ? widget.content as TextContent | null : null;
  return <>
    <NodeResizer isVisible={editable && selected && !editingText} minWidth={48} minHeight={32} maxWidth={12000} maxHeight={12000}
      color="#007cae" onResize={(_, box) => data.previewSize(box)} onResizeEnd={(_, box) => data.commitSize(box)} />
    <div className={styles.openNode} data-kind={item.type} data-selected={selected || undefined}
      data-drop={data.drop || undefined} data-editing={editingText || undefined}
      style={appearanceStyle(appearance)}>
      {frame ? (showName || selected) && <span className={styles.frameName}><Icon size={13} />{item.title}</span> :
        widget && <>
          {selected && editable && widget.type === "narrative" && !editingText &&
            <button type="button" className={`${styles.floatTextEdit} nodrag nopan`}
              onClick={(event) => { event.stopPropagation(); data.startText(); }}><Type size={14} />Edit text</button>}
          {editingText ? <RichTextEditor key={widget.id} initial={initial ?? { blocks: [] }} inline change={data.editText} onDone={data.stopText} /> :
            <div className={styles.openWidgetBody} style={{ padding: appearance?.padding ?? undefined }}
              onDoubleClick={editable && widget.type === "narrative" ? (event) => { event.stopPropagation(); data.startText(); } : undefined}>
              {showTitle && <h3>{widget.title}</h3>}
              {editable && initial && !initial.blocks.length ? <p className={styles.emptyText}>Double-click to add text</p> :
                <WidgetContent widget={widget} claims={report.claims} links={sources} running={data.running} surface={data.surface}
                  onRetry={data.retry} />}
            </div>}
        </>}
    </div>
  </>;
}

const nodeTypes = { "report-widget": CanvasNodeView };
const emptyEdges: [] = [];
const bounds = { padding: 0.16, maxZoom: 1 };
const grid: [number, number] = [4, 4];

function OpenCanvas({ report, layout, widgets, editing, focus, overview, sources, selectedView, surface = "reader" }: CanvasProps) {
  const flow = useReactFlow<CanvasNode>();
  const [hand, setHand] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [editingText, setEditingText] = useState<string | null>(null);
  const [liveBox, setLiveBox] = useState<{ id: string; box: CanvasBox } | null>(null);
  const [target, setTarget] = useState<CanvasTarget | null>(null);
  const [guides, setGuides] = useState<AlignmentGuide[]>([]);
  const lastFocus = useRef<number | null>(null);
  const initialPageFit = useRef(false);
  const items = canvasItems(layout).filter(({ type, id, section }) => {
    const widget = widgets.get(id);
    return type === "widget" ? Boolean(widget && (editing || widget.state !== "hidden")) :
      type === "page" || Boolean(editing || section?.groups.some(({ widgets: items }) =>
        items.some(({ id }) => widgets.get(id)?.state !== "hidden" && widgets.has(id))));
  });
  const baseById = new Map(items.map((item) => [item.id, item]));
  const owns = (item: CanvasItem, id: string): boolean => item.parent === id ||
    Boolean(item.parent && baseById.get(item.parent) && owns(baseById.get(item.parent)!, id));
  const subject = liveBox ? baseById.get(liveBox.id) : undefined;
  const moved = liveBox && subject ? { x: liveBox.box.x - subject.box.x, y: liveBox.box.y - subject.box.y } : null;
  const editable = Boolean(editing && !hand);
  const dropGroup = target ? baseById.get(target.parent) : undefined;
  const insertBefore = target?.before ? baseById.get(target.before) : undefined;
  const regularDrop = dropGroup?.group && dropGroup.group.layout !== "free";

  useEffect(() => {
    if (!focus || lastFocus.current === focus.revision) return;
    const item = canvasItems(layout).find(({ id }) => id === focus.id);
    if (!item) return;
    lastFocus.current = focus.revision;
    if (item.type === "page") {
      void flow.fitView({ ...bounds, nodes: [{ id: item.id }], duration: 170 });
      return;
    }
    void flow.setCenter(item.box.x + item.box.width / 2, item.box.y + item.box.height / 2,
      { zoom: Math.min(1.1, Math.max(.55, flow.getZoom())), duration: 170 });
  }, [flow, focus, layout]);

  useEffect(() => {
    if (initialPageFit.current || !flow.viewportInitialized || layout.outputLayout !== "document" || !layout.pages[0]) return;
    const first = layout.pages[0].id;
    initialPageFit.current = true;
    void flow.fitView({ ...bounds, nodes: [{ id: first }] });
  }, [flow, layout]);

  useEffect(() => {
    if (overview) void flow.fitView({ ...bounds, duration: 160 });
  }, [flow, overview]);

  function nodeBox(item: CanvasItem) {
    if (item.id === liveBox?.id) return liveBox.box;
    if (moved && liveBox && owns(item, liveBox.id)) return { ...item.box, x: item.box.x + moved.x, y: item.box.y + moved.y };
    return item.box;
  }

  const nodes: CanvasNode[] = items.map((item) => {
    const box = nodeBox(item);
    const selected = editing?.selected.includes(item.id) ?? selectedView === item.id;
    return {
      id: item.id, type: "report-widget", position: { x: box.x, y: box.y },
      width: box.width, height: box.height, selected: false,
      draggable: editable && editingText !== item.id && (item.type !== "page" || layout.outputLayout === "canvas"),
      selectable: false, focusable: editable,
      zIndex: item.type === "page" ? 0 : item.type === "section" ? 1 : item.type === "group" ? 2 : 3 + Number(selected),
      ariaLabel: widgets.get(item.id)?.title ?? item.title,
      data: {
        item, widget: widgets.get(item.id), selected, drop: target?.parent === item.id,
        editable, report, surface, sources: sources?.[item.id], showName: item.type === "page" || Boolean(editing && item.type === "section"),
        editingText: editable && editingText === item.id, running: editing?.running.has(item.id),
        previewSize: (box) => setLiveBox({ id: item.id, box }),
        commitSize: (box) => { setLiveBox(null); editing?.resize(item.id, clampBox(box)); },
        editText: (text) => editing?.editText(item.id, text),
        startText: () => { editing?.select(item.id); setEditingText(item.id); },
        stopText: () => setEditingText(null),
        retry: editing ? () => editing.retry(item.id) : undefined,
      },
    };
  });

  function nodeTarget(event: MouseEvent | TouchEvent, node: CanvasNode, box: CanvasBox) {
    const input = "clientX" in event ? event : event.changedTouches[0];
    const point = input ? flow.screenToFlowPosition({ x: input.clientX, y: input.clientY }) : node.position;
    return dropTarget(layout, items, { kind: "move", id: node.id, level: node.data.item.type }, point, box);
  }

  function aligned(event: MouseEvent | TouchEvent, node: CanvasNode) {
    const box = { ...node.data.item.box, ...node.position };
    const lines = event.altKey ? [] : alignmentGuides(box, items.filter(({ id, type }) =>
      id !== node.id && type === node.data.item.type).map(({ box }) => box), 6 / Math.max(.4, flow.getZoom()));
    for (const { axis, at } of lines) {
      const half = box[axis === "x" ? "width" : "height"] / 2;
      const end = box[axis] + half * 2;
      const center = box[axis] + half;
      box[axis] += at - (Math.abs(end - at) < Math.abs(center - at) ? end : center);
    }
    return { box: clampBox(box), lines };
  }

  const onNodeDrag: OnNodeDrag<CanvasNode> = (event, node) => {
    const { box, lines } = aligned(event, node);
    setLiveBox({ id: node.id, box });
    setTarget(nodeTarget(event, node, box));
    setGuides(lines);
  };
  const onNodeDragStop: OnNodeDrag<CanvasNode> = (event, node) => {
    const { box } = aligned(event, node);
    const drop = nodeTarget(event, node, box);
    setLiveBox(null);
    setTarget(null);
    setGuides([]);
    editing?.move(node.id, drop);
  };

  function nativeTarget(event: DragEvent<HTMLDivElement>) {
    const item = editing?.drag;
    if (!item) return;
    const point = flow.screenToFlowPosition({ x: event.clientX, y: event.clientY }, { snapToGrid: true });
    const source = item.kind === "move" ? baseById.get(item.id)?.box : null;
    const box = source ? { ...source, ...point } : insertBox(item.kind === "insert" ? item.type : "narrative", point);
    return dropTarget(layout, items, item, point, box);
  }

  return (
    <div className={styles.openViewport} data-output={layout.outputLayout} data-tool={hand ? "hand" : "select"}
      onDragOver={(event) => {
        const drop = nativeTarget(event);
        if (!drop) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = editing?.drag?.kind === "insert" ? "copy" : "move";
        setTarget(drop);
      }}
      onDragLeave={(event) => { if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setTarget(null); }}
      onDrop={(event) => {
        const drop = nativeTarget(event);
        if (!drop) return;
        event.preventDefault();
        editing?.drop(drop);
        setTarget(null);
      }}>
      <ReactFlow<CanvasNode> nodes={nodes} edges={emptyEdges} nodeTypes={nodeTypes}
        fitView={layout.outputLayout === "canvas"} fitViewOptions={{ ...bounds, minZoom: .52 }} minZoom={0.08} maxZoom={2.8}
        snapToGrid snapGrid={grid} nodesDraggable={editable} nodesConnectable={false} elementsSelectable={false}
        deleteKeyCode={null} disableKeyboardA11y
        panOnDrag zoomOnScroll={false} panOnScroll zoomOnDoubleClick={false}
        onMove={(_, viewport) => setZoom(Math.round(viewport.zoom * 100))}
        onPaneClick={() => { if (editable) editing?.select(null); setEditingText(null); }}
        onNodeClick={(event, node) => {
          if (!editable || node.id === editingText) return;
          setEditingText(null);
          editing?.select(node.id, event.shiftKey);
        }}
        onNodeDragStart={(_, node) => { setEditingText(null); editing?.select(node.id); }}
        onNodeDrag={onNodeDrag} onNodeDragStop={onNodeDragStop}
        proOptions={{ hideAttribution: true }} aria-label={layout.outputLayout === "document" ? "Report pages" : "Open report canvas"}>
        {layout.outputLayout === "canvas" && <Background color="#b6c7d7" bgColor="#ecf2f8" gap={20} size={1.05} />}
        {guides.length > 0 && <ViewportPortal><AlignmentGuides guides={guides} /></ViewportPortal>}
        {target?.box && editing?.drag && !regularDrop && <ViewportPortal>
          <div className={styles.openDropPreview} style={{
            left: target.box.x, top: target.box.y, width: target.box.width, height: target.box.height,
          }} aria-hidden />
        </ViewportPortal>}
        {target?.box && regularDrop && dropGroup && <ViewportPortal>
          <div className={styles.openDropLine} style={{ left: insertBefore?.box.x ?? dropGroup.box.x,
            top: insertBefore ? insertBefore.box.y - 5 : dropGroup.box.y + dropGroup.box.height + 4,
            width: insertBefore?.box.width ?? dropGroup.box.width }} aria-hidden />
        </ViewportPortal>}
        {!items.length && <Panel position="top-center" className={styles.canvasEmpty}>
          <p>{editing ? "This canvas is empty." : "There are no widgets in this report."}</p>
          {editing && <StudioButton icon={Plus} onClick={editing.insert}>Insert a widget</StudioButton>}
        </Panel>}
        <Panel position="bottom-right" className={styles.openControls}>
          {editing && <div className={styles.toolButtons} role="group" aria-label="Canvas tool">
            <IconButton icon={MousePointer2} label="Select and move widgets" aria-pressed={!hand} onClick={() => setHand(false)} />
            <IconButton icon={Hand} label="Pan canvas" aria-pressed={hand} onClick={() => setHand(true)} />
          </div>}
          <IconButton icon={Minus} label="Zoom out" onClick={() => void flow.zoomOut({ duration: 110 })} />
          <span>{zoom}%</span>
          <IconButton icon={Plus} label="Zoom in" onClick={() => void flow.zoomIn({ duration: 110 })} />
          <IconButton icon={Expand} label="Fit all widgets" onClick={() => void flow.fitView({ ...bounds, duration: 160 })} />
        </Panel>
      </ReactFlow>
    </div>
  );
}

export function OpenReportCanvas(props: CanvasProps) {
  return <ReactFlowProvider><OpenCanvas {...props} /></ReactFlowProvider>;
}
