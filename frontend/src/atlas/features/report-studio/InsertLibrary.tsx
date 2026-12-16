import { useState } from "react";
import { BarChart3, File, Hash, Heading, LayoutPanelTop, Layers, Minus, Search, Table2, Type } from "lucide-react";

import { type DragItem, type InsertKind, widgetNames } from "./layout";
import { graphics, type GraphicInsert } from "./report-graphics";
import styles from "./studio.module.css";

export const widgetIcons = { narrative: Type, chart: BarChart3, table: Table2, kpi: Hash, studio: LayoutPanelTop };
const elements = [
  { kind: "narrative", title: widgetNames.narrative, Icon: Type },
  { kind: "heading", title: "Heading", Icon: Heading },
  { kind: "chart", title: widgetNames.chart, Icon: BarChart3, data: true },
  { kind: "table", title: widgetNames.table, Icon: Table2, data: true },
  { kind: "kpi", title: widgetNames.kpi, Icon: Hash, data: true },
  { kind: "divider", title: "Divider", Icon: Minus },
] as const;
const containers = [
  { kind: "page", title: "Page", Icon: File },
  { kind: "section", title: "Section", Icon: LayoutPanelTop },
  { kind: "group", title: "Group", Icon: Layers },
] as const;
const shapes = (Object.keys(graphics) as GraphicInsert[]).map((kind) => ({ kind, ...graphics[kind] }));

export function InsertLibrary({ dataReady, add, startDrag, stopDrag }: {
  dataReady: boolean; add: (kind: InsertKind) => void;
  startDrag: (item: DragItem, transfer: DataTransfer) => void;
  stopDrag: () => void;
}) {
  const [query, setQuery] = useState("");
  const matches = (title: string) => title.toLowerCase().includes(query.trim().toLowerCase());

  function shelf(title: string, entries: readonly (typeof elements[number] | typeof containers[number] | typeof shapes[number])[]) {
    const choices = entries.filter((entry) => matches(entry.title));
    return choices.length ? <><h2>{title}</h2><div className={styles.libraryGrid}>
      {choices.map((entry) => {
        const { kind, title, Icon } = entry;
        const disabled = "data" in entry && !dataReady;
        return <button key={kind} type="button" disabled={disabled} draggable={!disabled}
          onDragStart={(event) => startDrag({ kind: "insert", type: kind }, event.dataTransfer)} onDragEnd={stopDrag}
          onClick={() => add(kind)}><Icon size={22} aria-hidden /><span>{title}</span></button>;
      })}
    </div></> : null;
  }
  return <div className={styles.library}>
    <label className={styles.search}><Search size={15} aria-hidden />
      <input aria-label="Search widgets" placeholder="Search widgets" value={query} onChange={(event) => setQuery(event.target.value)} />
    </label>
    {shelf("Widgets", elements)}
    {shelf("Shapes and lines", shapes)}
    {shelf("Containers", containers)}
    {!dataReady && <p className={styles.quiet}>Data widgets need an indicator in the report request.</p>}
    {query && ![...elements, ...shapes, ...containers].some(({ title }) => matches(title)) && <p className={styles.quiet}>No matching widgets.</p>}
  </div>;
}
