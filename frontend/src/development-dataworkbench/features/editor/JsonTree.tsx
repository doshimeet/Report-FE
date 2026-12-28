import { useMemo, useState, type ReactNode } from "react";

import { messages } from "@/development-dataworkbench/platform/messages";

const m = messages.uiTree;

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

const isObject = (value: Json): value is { [key: string]: Json } =>
  value !== null && typeof value === "object" && !Array.isArray(value);

// A folded node says what it is, as the browser's inspector does: an entity by its type and title,
// anything else by its size.
function preview(value: Json): string {
  if (Array.isArray(value)) return `[${value.length}]`;
  if (!isObject(value)) return "";
  const type = typeof value.entity_type === "string" ? value.entity_type : null;
  const name = [value.title, value.widget_instance_id, value.path].find((item) => typeof item === "string" && item !== "");
  // A page says its address too, so the pages of a product can be read while folded.
  const path = type === "page" && typeof value.path === "string" ? ` ${value.path}` : "";
  if (type) return name ? `${type} “${name}”${path}` : type;
  const keys = Object.keys(value);
  return keys.length === 0 ? "{}" : `{${keys.slice(0, 3).join(", ")}${keys.length > 3 ? ", …" : ""}}`;
}

function Leaf({ value }: { value: Json }) {
  if (typeof value === "string") return <span className="json-string">“{value}”</span>;
  if (typeof value === "number") return <span className="json-number">{value}</span>;
  if (typeof value === "boolean") return <span className="json-boolean">{String(value)}</span>;
  if (Array.isArray(value)) return <span className="json-quiet">[]</span>;
  if (value === null) return <span className="json-quiet">null</span>;
  return <span className="json-quiet">{"{}"}</span>;
}

function Node({
  name,
  value,
  depth,
  open,
  openDepth,
}: {
  name: ReactNode;
  value: Json;
  depth: number;
  open: boolean | null;
  openDepth: number;
}) {
  const starts = open ?? depth < openDepth;
  // What is inside is drawn the first time it is opened: a whole product has thousands of lines.
  const [drawn, setDrawn] = useState(starts);
  const entries: [string, Json][] = Array.isArray(value)
    ? value.map((item, index) => [String(index), item])
    : isObject(value)
      ? Object.entries(value)
      : [];
  const label = name === null ? null : <span className="json-key">{name}</span>;
  if (entries.length === 0) {
    return (
      <div className="json-row">
        {label}
        {label ? <span className="json-quiet">: </span> : null}
        <Leaf value={value} />
      </div>
    );
  }
  return (
    <details
      open={starts}
      className="json-node"
      onToggle={(event) => {
        if (event.currentTarget.open) setDrawn(true);
      }}
    >
      <summary className="json-row">
        {label}
        {label ? <span className="json-quiet">: </span> : null}
        <span className="json-preview">{preview(value)}</span>
      </summary>
      <div className="json-children">
        {drawn
          ? entries.map(([key, item]) => (
              <Node key={key} name={key} value={item} depth={depth + 1} open={open} openDepth={openDepth} />
            ))
          : null}
      </div>
    </details>
  );
}

// Presentational (R-27). The JSON as a tree to read: every object and array folds and unfolds
// with its arrow, by pointer or by keyboard (native details and summary). Editing happens in the
// text view. `open` forces every node open or closed; null lets each start by its depth,
// open above `openDepth`. A text that
// is not valid JSON says so, and the text view shows where.
export function JsonTree({ text, open, openDepth }: { text: string; open: boolean | null; openDepth: number }) {
  const parsed = useMemo(() => {
    try {
      return { ok: true as const, value: JSON.parse(text) as Json };
    } catch {
      return { ok: false as const };
    }
  }, [text]);
  if (!parsed.ok) return <p className="p-3 text-xs text-ink-muted">{m.treeInvalid}</p>;
  return (
    <div className="json-tree">
      <Node name={null} value={parsed.value} depth={0} open={open} openDepth={openDepth} />
    </div>
  );
}
