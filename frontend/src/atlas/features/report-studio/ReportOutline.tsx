import { useState, type DragEvent, type KeyboardEvent, type ReactNode } from "react";
import { ChevronDown, ChevronRight, File, Layers, LayoutPanelTop, Plus, type LucideIcon } from "lucide-react";

import type { DocumentLayout } from "@/atlas/services/report-document";
import type { ApiWidget } from "@/atlas/services/types";

import { isPageWidget } from "./canvas-geometry";
import { IconButton } from "./StudioChrome";
import { widgetIcons } from "./InsertLibrary";
import { type Destination, type DragItem, type NodeType } from "./layout";
import styles from "./studio.module.css";

type Row = { id: string; title: string; level: NodeType; Icon: LucideIcon; parent: string; state?: ApiWidget["state"]; children?: Row[] };

function rows(layout: DocumentLayout, widgets: Map<string, ApiWidget>): Row[] {
  return layout.pages.flatMap((page) => {
    const children = page.sections.filter(({ hidden }) => !hidden).flatMap((section) => {
      const groups: Row[] = section.groups.map((group) => ({
        id: group.id, title: group.title, level: "group", Icon: Layers, parent: section.id,
        children: group.widgets.flatMap(({ id }) => {
          const widget = widgets.get(id);
          return widget ? [{ id, title: widget.title, level: "widget" as const, parent: group.id,
            Icon: widgetIcons[widget.type], state: widget.state }] : [];
        }),
      }));
      if (section.loose) return groups.flatMap((group) => group.children ?? []);
      return [{ id: section.id, title: section.title, level: "section" as const, Icon: LayoutPanelTop,
        parent: page.id, children: groups }];
    });
    return isPageWidget(layout, page) ? [{ id: page.id, title: page.title, level: "page", Icon: File,
      parent: "report", children }] : children;
  });
}

function targetFor(item: DragItem | null, row: Row): Destination | undefined {
  if (!item || (item.kind === "move" && row.id === item.id)) return;
  const level = item.kind === "move" ? item.level :
    item.type === "page" || item.type === "section" || item.type === "group" ? item.type : "widget";
  if (level === row.level) return { parent: row.parent, before: row.id };
  if ((level === "widget" && (row.level === "group" || row.level === "section" || row.level === "page")) ||
    (level === "group" && row.level === "section") || (level === "section" && row.level === "page")) return { parent: row.id };
}

export function ReportOutline({ layout, widgets, selected, onSelect, editing }: {
  layout: DocumentLayout; widgets: Map<string, ApiWidget>; selected: string[];
  onSelect: (id: string, multiple: boolean) => void;
  editing?: {
    drag: DragItem | null;
    onAdd: () => void;
    onDrag: (item: DragItem, transfer: DataTransfer) => void;
    onEnd: () => void;
    onDrop: (target: Destination) => void;
    onMove: (id: string, step: -1 | 1, cross: boolean) => void;
  };
}) {
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [hover, setHover] = useState<{ id: string; before: boolean } | null>(null);
  const drag = editing?.drag ?? null;

  function keyboard(event: KeyboardEvent<HTMLButtonElement>, row: Row) {
    const step = event.key === "ArrowUp" || event.key === "ArrowLeft" ? -1 : 1;
    if (editing && event.altKey && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) {
      event.preventDefault();
      editing.onMove(row.id, step, event.key === "ArrowLeft" || event.key === "ArrowRight");
      requestAnimationFrame(() => document.getElementById(`outline-${row.id}`)?.focus());
      return;
    }
    if (!event.altKey && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      event.preventDefault();
      const visible = Array.from(event.currentTarget.closest("aside")?.querySelectorAll<HTMLButtonElement>("[data-outline-row]") ?? []);
      visible[visible.indexOf(event.currentTarget) + step]?.focus();
    }
  }

  function render(row: Row, depth: number): ReactNode {
    const expanded = !collapsed.includes(row.id);
    const expandable = !!row.children?.length;
    const Icon = row.Icon;
    const receive = (event: DragEvent, drop: boolean) => {
      const target = targetFor(drag, row);
      if (!editing || !target) return;
      event.preventDefault();
      event.stopPropagation();
      if (drop) {
        setHover(null);
        editing.onDrop(target);
      } else {
        event.dataTransfer.dropEffect = drag?.kind === "insert" ? "copy" : "move";
        setHover({ id: row.id, before: Boolean(target.before) });
      }
    };
    return <li key={row.id}>
      <div className={styles.treeRow} data-selected={selected.includes(row.id)}
        data-drop={drag && hover?.id === row.id ? (hover.before ? "before" : "inside") : undefined}
        style={{ paddingInlineStart: 7 + depth * 13 }}
        onDragOver={(event) => receive(event, false)} onDrop={(event) => receive(event, true)}
        onDragLeave={(event) => {
          if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setHover(null);
        }}>
        {expandable ? <button type="button" className={styles.disclosure} aria-label={`${expanded ? "Collapse" : "Expand"} ${row.title}`}
          aria-expanded={expanded} onClick={() => setCollapsed((items) => expanded ? [...items, row.id] : items.filter((id) => id !== row.id))}>
          {expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        </button> : <span className={styles.disclosureSpacer} />}
        <button type="button" className={styles.treeItem} id={`outline-${row.id}`} data-outline-row
          aria-current={selected.includes(row.id) ? "true" : undefined} title={row.title}
          onClick={(event) => onSelect(row.id, event.shiftKey)} onKeyDown={(event) => keyboard(event, row)} draggable={Boolean(editing)}
          onDragStart={editing && ((event) => editing.onDrag({ kind: "move", id: row.id, level: row.level }, event.dataTransfer))}
          onDragEnd={editing?.onEnd}>
          <Icon size={15} aria-hidden /><span>{row.title}</span>
          {row.state === "failed" && <span className={styles.issueDot} aria-label="Query failed" />}
          {row.state === "generating" && <i className={styles.statusDot} aria-label="Generating" />}
        </button>
      </div>
      {expanded && expandable && <ul>{row.children?.map((child) => render(child, depth + 1))}</ul>}
    </li>;
  }

  return (
    <div className={styles.outline}>
      <div className={styles.panelHeading}><h2>Layers</h2>{editing && <IconButton icon={Plus} label={layout.outputLayout === "document" ? "Add page" : "Add section"} onClick={editing.onAdd} />}</div>
      <ul aria-label="Report outline">{rows(layout, widgets).map((row) => render(row, 0))}</ul>
      {editing && <div className={styles.outlineHint}>
        <p><kbd>Alt</kbd> + arrow keys to move items</p>
        <p><kbd>Shift</kbd> + click to select widgets</p>
      </div>}
    </div>
  );
}
