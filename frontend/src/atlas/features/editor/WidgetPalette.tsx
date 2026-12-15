import { useState, type DragEvent } from "react";
import { Search } from "lucide-react";

import { WIDGET_DRAG_MIME } from "@/atlas/canvas/types";
import type { WidgetKind } from "@/atlas/domain/widget";
import type { WidgetDefinition } from "@/atlas/registries/widget-registry";
import { messages } from "@/atlas/platform/messages";

const groups = [
  ["Text", ["narrative", "text", "richtext"]],
  ["Media", ["image", "video", "audio"]],
  ["Data", ["kpi", "stat", "value", "stats", "table", "datatable", "manual-table", "chart", "manual-chart", "line", "bar", "area", "pie", "scatter", "map"]],
  ["Graphics", ["shape", "icon", "line-rule", "connector"]],
  ["Layout", ["container", "page-break"]],
  ["References", ["contents", "footnote", "sources"]],
  ["Controls", ["filter", "view-switcher", "link"]],
] as const satisfies readonly (readonly [string, readonly WidgetKind[]])[];

export function WidgetPalette({ items, onAdd, menuId }: {
  items: readonly WidgetDefinition[];
  onAdd: (kind: WidgetKind) => void;
  menuId?: string;
}) {
  const [query, setQuery] = useState("");
  const visible = groups.flatMap(([label, kinds]) => {
    const allowed: readonly WidgetKind[] = kinds;
    const matches = items.filter((item) => allowed.includes(item.kind) &&
      `${label} ${item.label} ${item.kind}`.toLowerCase().includes(query.trim().toLowerCase()));
    return matches.length ? [{ label, matches }] : [];
  });

  function drag(event: DragEvent, kind: WidgetKind) {
    event.dataTransfer.setData(WIDGET_DRAG_MIME, kind);
    event.dataTransfer.effectAllowed = "copy";
  }

  return <div id={menuId} className="flex max-h-[58dvh] flex-col" aria-label={messages.editorShell.addWidgetMenu}>
    <label className="flex shrink-0 items-center gap-2 border-b border-border px-3 py-2 text-ink-muted">
      <Search aria-hidden className="size-4 shrink-0" />
      <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search widgets"
        placeholder="Search widgets" className="min-w-0 flex-1 rounded-sm bg-transparent px-1 py-1 text-sm text-ink focus-visible:outline-ring" />
    </label>
    <div className="overflow-y-auto overscroll-contain p-2" role={menuId ? "menu" : undefined} aria-label="Widgets">
      {visible.map(({ label, matches }) => <div key={label} role={menuId ? "group" : undefined} aria-label={label} className="pb-2 last:pb-0">
        <p className="px-2 py-1 text-xs font-semibold text-ink-muted">{label}</p>
        {matches.map(({ kind, label: title, icon: Icon }) => <button key={kind} type="button" role={menuId ? "menuitem" : undefined}
          aria-label={messages.palette.addLabel(title)} draggable={!menuId} onDragStart={(event) => drag(event, kind)}
          onClick={() => onAdd(kind)} className="flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-start text-sm font-medium text-ink hover:bg-tint-hover focus-visible:outline-2 focus-visible:outline-ring">
          <Icon aria-hidden className="size-4 shrink-0 text-primary" />{title}
        </button>)}
      </div>)}
      {!visible.length ? <p role="status" className="p-2 text-sm text-ink-muted">No widgets match this search.</p> : null}
    </div>
  </div>;
}
