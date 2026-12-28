import { useId } from "react";
import { Plus, Trash2 } from "lucide-react";

import { isCategoryKind, type CategoryDatum, type ScatterDatum, type WidgetModel, type WidgetPatch } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type EditorProps = { widget: WidgetModel; onChange: (patch: WidgetPatch) => void };

// Type-specific properties for the chart widgets (the data behind the chart). Plain labelled
// number and text inputs in rows, so the data can be edited without the canvas.
const t = messages.properties.data;

function toNumber(raw: string, fallback: number): number {
  const value = Number(raw);
  return raw.trim() === "" || Number.isNaN(value) ? fallback : value;
}

function Field({
  label,
  children,
}: {
  label: string;
  children: (labelId: string) => React.ReactNode;
}) {
  const id = useId();
  return (
    <div className="grid min-w-0 gap-1">
      <label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </label>
      {children(id)}
    </div>
  );
}

function AddRow({ onClick }: { onClick: () => void }) {
  return (
    <Button type="button" variant="outline" size="sm" onClick={onClick} className="self-start">
      <Plus aria-hidden />
      {t.addRow}
    </Button>
  );
}

function RemoveRow({ n, onClick }: { n: number; onClick: () => void }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      aria-label={t.removeRow(n)}
      onClick={onClick}
      className="mb-1 size-7 self-end"
    >
      <Trash2 aria-hidden />
    </Button>
  );
}

// Bar, pie, line, area, key figure, table and map share one shape: a label and a value per row.
export function CategoryDataEditor({ widget, onChange }: EditorProps) {
  const content = widget.content;
  if (!("data" in content) || !isCategoryKind(content.type)) return null;
  const kind = content.type;
  const data = content.data as CategoryDatum[];
  const commit = (next: CategoryDatum[]) =>
    onChange({ content: { type: kind, data: next } as WidgetModel["content"] });
  const edit = (i: number, patch: Partial<CategoryDatum>) =>
    commit(data.map((d, index) => (index === i ? { ...d, ...patch } : d)));

  return (
    <fieldset className="grid gap-3">
      <legend className="mb-1 text-sm font-medium">{t.title}</legend>
      {kind === "map" ? (
        <p className="-mt-1 text-xs text-muted-foreground">{messages.charts.mapCodeHint}</p>
      ) : null}
      {data.map((d, i) => (
        <div key={i} role="group" aria-label={t.rowGroup(i + 1)} className="flex items-end gap-2">
          <Field label={t.label}>
            {(id) => (
              <Input
                id={id}
                value={d.label}
                onChange={(e) => edit(i, { label: e.target.value })}
              />
            )}
          </Field>
          <Field label={t.value}>
            {(id) => (
              <Input
                id={id}
                type="number"
                inputMode="decimal"
                value={d.value}
                onChange={(e) => edit(i, { value: toNumber(e.target.value, 0) })}
              />
            )}
          </Field>
          <RemoveRow n={i + 1} onClick={() => commit(data.filter((_, index) => index !== i))} />
        </div>
      ))}
      <AddRow onClick={() => commit([...data, { label: "", value: 0 }])} />
    </fieldset>
  );
}

export function ScatterDataEditor({ widget, onChange }: EditorProps) {
  const content = widget.content;
  if (content.type !== "scatter") return null;
  const data = content.data;
  const commit = (next: ScatterDatum[]) => onChange({ content: { type: "scatter", data: next } });
  const edit = (i: number, patch: Partial<ScatterDatum>) =>
    commit(data.map((d, index) => (index === i ? { ...d, ...patch } : d)));

  return (
    <fieldset className="grid gap-3">
      <legend className="mb-1 text-sm font-medium">{t.title}</legend>
      {data.map((d, i) => (
        <div key={i} role="group" aria-label={t.rowGroup(i + 1)} className="flex items-end gap-2">
          <Field label={t.label}>
            {(id) => (
              <Input
                id={id}
                value={d.label}
                onChange={(e) => edit(i, { label: e.target.value })}
              />
            )}
          </Field>
          <Field label={t.x}>
            {(id) => (
              <Input
                id={id}
                type="number"
                inputMode="decimal"
                value={d.x}
                onChange={(e) => edit(i, { x: toNumber(e.target.value, 0) })}
              />
            )}
          </Field>
          <Field label={t.y}>
            {(id) => (
              <Input
                id={id}
                type="number"
                inputMode="decimal"
                value={d.y}
                onChange={(e) => edit(i, { y: toNumber(e.target.value, 0) })}
              />
            )}
          </Field>
          <RemoveRow n={i + 1} onClick={() => commit(data.filter((_, index) => index !== i))} />
        </div>
      ))}
      <AddRow onClick={() => commit([...data, { label: "", x: 0, y: 0 }])} />
    </fieldset>
  );
}
