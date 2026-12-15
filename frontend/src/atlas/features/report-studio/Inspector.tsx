import { ArrowDown, ArrowUp, Columns2, Combine, Layers, LayoutPanelTop, Move, PanelRightClose, Rows3, Trash2, Unlink } from "lucide-react";
import { useState, type ReactNode } from "react";

import type { ApiReport, ApiWidget, TextContent } from "@/atlas/services/types";
import type { CanvasAppearance, CanvasBox, LayoutGroup, WidgetEdit } from "@/atlas/services/report-document";

import { RichTextEditor } from "./RichTextEditor";
import { widgetIcons } from "./InsertLibrary";
import { IconButton, StudioButton } from "./StudioChrome";
import { type Located, widgetNames } from "./layout";
import styles from "./studio.module.css";

export function piecesText(pieces: TextContent["blocks"][number]["children"]) {
  return pieces.map((piece) => "text" in piece ? piece.text : piece.display).join("");
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className={styles.field}>{label}{children}</label>;
}

function NameInput({ name, save }: { name: string; save: (text: string) => void }) {
  const [value, setValue] = useState(name);
  return <input value={value} maxLength={200} onChange={(event) => setValue(event.target.value)}
    onBlur={() => { if (value.trim()) save(value.trim()); else setValue(name); }}
    onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} />;
}

function TextField({ label, value, limit, onSave }: { label: string; value: string; limit: number; onSave: (value: string) => void }) {
  const [text, setText] = useState(value);
  return <Field label={label}><textarea rows={4} value={text} maxLength={limit} onChange={(event) => setText(event.target.value)}
    onBlur={() => { if (text !== value) onSave(text); }} /></Field>;
}

const layoutChoices = [
  { layout: "stack", label: "Stack", Icon: Rows3 },
  { layout: "columns", label: "Columns", Icon: Columns2 },
  { layout: "free", label: "Free", Icon: Move },
] as const;

export function Inspector({ selection, widget, report, editable, selectedCount, reportTitle, onClose, rename, renameReport, edit, setLayout, resize,
  move, moveTo, groups, groupSelected, ungroup, remove, canUngroup, canMoveUp, canMoveDown, box, appearance, autoSize, documentMode, canRemove }: {
  selection?: Located; widget?: ApiWidget; report: ApiReport; editable: boolean; selectedCount: number;
  reportTitle: string; onClose: () => void; rename: (title: string) => void; renameReport: (title: string) => void;
  edit: (patch: Partial<WidgetEdit>) => void; remove: () => void;
  setLayout: (layout: LayoutGroup["layout"]) => void; resize: (size: Partial<CanvasBox>) => void;
  box?: CanvasBox; documentMode: boolean; canRemove: boolean; appearance: (patch: Partial<CanvasAppearance>) => void; autoSize: (enabled: boolean) => void;
  move: (direction: -1 | 1) => void; moveTo: (id: string) => void; groups: { id: string; label: string }[];
  groupSelected: () => void; ungroup: () => void; canUngroup: boolean; canMoveUp: boolean; canMoveDown: boolean;
}) {
  const type = selection?.type ?? "page";
  const itemName = widget?.title ?? (selection && "title" in selection.node ? selection.node.title : "");
  const heading = selectedCount > 1 ? `${selectedCount} widgets` : widget ? widgetNames[widget.type] :
    type.charAt(0).toUpperCase() + type.slice(1);
  const Icon = widget ? widgetIcons[widget.type] : type === "group" ? Layers : LayoutPanelTop;
  const plan = widget?.plan;
  const indicator = plan ? report.intake.indicators.findIndex(({ id, database }) =>
    id === plan.indicator.id && database === plan.indicator.database) : -1;
  const period = plan?.period ?? report.intake.period;
  const group = selection && "group" in selection ? selection.group : selection?.type === "section" ? selection.section.groups[0] : null;
  const look = selection?.type === "widget" || selection?.type === "section" ? selection.node.appearance : null;
  const controls = [
    { key: "x", title: "X position", min: -100000, max: 100000 },
    { key: "y", title: "Y position", min: -100000, max: 100000 },
    { key: "width", title: "Width", min: 48, max: 12000 },
    { key: "height", title: "Height", min: 32, max: 12000 },
  ] as const;
  return (
    <aside className={styles.inspector} aria-label="Properties">
      <div className={styles.panelHeading}><h2>Properties</h2><IconButton icon={PanelRightClose} label="Hide properties" onClick={onClose} /></div>
      {selection && <div className={styles.inspectIdentity}>
        <div className={styles.inspectorIcon}><Icon size={19} /></div>
        <div><strong>{heading}</strong><p>{type === "page" ? "Report" : type === "section" ? selection.page.title :
          type === "group" && "section" in selection ? selection.section.title : group?.title}</p></div>
      </div>}
      {selectedCount > 1 ? <div className={styles.inspectBlock}><StudioButton icon={Combine} onClick={groupSelected} disabled={!editable}>Group selected</StudioButton></div> :
        !selection ? <div className={styles.inspectBlock}><h3>Report</h3>
          <Field label="Report title">
            {editable ? <NameInput key={reportTitle} name={reportTitle} save={(value) => { if (value !== reportTitle) renameReport(value); }} /> : <span>{reportTitle}</span>}
          </Field>
          <p className={styles.quiet}>Select a widget or section to edit its properties.</p>
        </div> : <>
          <div className={styles.inspectBlock}>
            <h3>Content</h3>
            <Field label="Name">
              {editable ? <NameInput key={`${selection.node.id}:${itemName}`} name={itemName} save={(value) => { if (value !== itemName) rename(value); }} /> : <span>{itemName}</span>}
            </Field>
            {widget?.type === "narrative" && editable &&
              <RichTextEditor key={widget.id} initial={(widget.content as TextContent | null) ?? { blocks: [] }}
                change={(richText) => edit({ rich_text: richText })} />}
            {widget && widget.type !== "narrative" && widget.type !== "studio" && editable &&
              <TextField key={`${widget.id}:${widget.state}:${widget.row_version}`} label="Finding" limit={3000}
                value={piecesText(widget.insight?.children ?? [])} onSave={(finding) => edit({ finding })} />}
          </div>
          {group && !widget && <div className={styles.inspectBlock}>
            <h3>Layout</h3>
            <div className={styles.layoutChoices} role="group" aria-label="Group layout">
              {layoutChoices.map(({ layout, label, Icon }) => <button key={layout} type="button" aria-pressed={group.layout === layout}
                disabled={!editable} onClick={() => setLayout(layout)}><Icon size={17} />{label}</button>)}
            </div>
            {editable && type === "group" && canUngroup && <StudioButton icon={Unlink} onClick={ungroup}>Ungroup widgets</StudioButton>}
          </div>}
          {box && <div className={styles.inspectBlock}><h3>Position and size</h3>
            <div className={styles.dimensions}>
              {controls.filter(({ key }) => !(documentMode && type === "page" && (key === "x" || key === "y"))).map(({ key, title, min, max }) => <Field key={key} label={title}>
                <input key={box[key]} type="number" min={min} max={max} disabled={!editable} defaultValue={box[key]}
                  onBlur={(event) => {
                    const value = event.currentTarget.valueAsNumber;
                    if (Number.isFinite(value) && value >= min && value <= max && value !== box[key]) resize({ [key]: value });
                    else event.currentTarget.value = String(box[key]);
                  }} onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} />
              </Field>)}
            </div>
            {selection.type === "section" && editable && <label className={styles.checkField}>
              <input type="checkbox" checked={selection.section.auto_fit !== false} onChange={(event) => autoSize(event.target.checked)} />
              Expand to fit widgets
            </label>}
            {editable && widget && groups.length > 0 && <Field label="Move to group">
              <select value={selection.type === "widget" && selection.section.loose ? "" : group?.id ?? ""} onChange={(event) => moveTo(event.target.value)}>
                <option value="" disabled>On open canvas</option>
                {groups.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
              </select>
            </Field>}
          </div>}
          {editable && (type === "section" || type === "widget") && <div className={styles.inspectBlock}>
            <h3>Appearance</h3>
            <div className={styles.dimensions}>
              <Field label="Fill"><input type="color" value={look?.fill ?? (type === "section" ? "#f6fafd" : "#ffffff")}
                onChange={(event) => appearance({ fill: event.target.value })} /></Field>
              <Field label="Border"><input type="color" value={look?.border ?? "#dce5ed"}
                onChange={(event) => appearance({ border: event.target.value })} /></Field>
              <Field label="Padding"><input type="number" min={0} max={64} key={look?.padding ?? -1} defaultValue={look?.padding ?? 20}
                onBlur={(event) => {
                  const value = event.currentTarget.valueAsNumber;
                  if (Number.isInteger(value) && value >= 0 && value <= 64) appearance({ padding: value });
                  else event.currentTarget.value = String(look?.padding ?? 20);
                }} onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} /></Field>
              <StudioButton onClick={() => appearance({ fill: null, border: null, padding: null, show_title: null })}>Reset</StudioButton>
            </div>
            {widget && <label className={styles.checkField}><input type="checkbox"
              checked={look?.show_title ?? widget.type !== "narrative"} onChange={(event) => appearance({ show_title: event.target.checked })} />Show widget title</label>}
          </div>}
          {widget && widget.type !== "studio" && widget.type !== "narrative" && <div className={styles.inspectBlock}><h3>Data source</h3>
            {editable && report.intake.indicators.length > 1 && <Field label="Indicator">
              <select key={widget.id} value={indicator < 0 ? "" : indicator} onChange={(event) => edit({ indicator: Number(event.target.value) })}>
                {indicator < 0 && <option value="" disabled>Choose an indicator</option>}
                {report.intake.indicators.map(({ id, database }, index) => {
                  const match = report.pages.flatMap(({ widgets }) => widgets).find(({ plan }) => plan?.indicator.id === id && plan.indicator.database === database);
                  return <option key={`${database}/${id}`} value={index}>{match?.plan?.indicator.name ?? id}</option>;
                })}
              </select>
            </Field>}
            <dl className={styles.dataDetails}>
              <dt>Source</dt><dd>{plan?.indicator.source === "data360" || !plan ? "Data360" : plan.indicator.source}</dd>
              {plan?.indicator.name && <><dt>Indicator</dt><dd>{plan.indicator.name}</dd></>}
              <dt>Geography</dt><dd>{(plan?.economies ?? report.intake.economies).join(", ")}</dd>
              <dt>Period</dt><dd>{period.from === period.to ? period.from : `${period.from} to ${period.to}`}</dd>
              {plan?.unit && <><dt>Unit</dt><dd>{plan.unit}</dd></>}
            </dl>
          </div>}
          {editable && <div className={styles.inspectBlock}>
            <h3>Reading order</h3>
            <div className={styles.orderButtons}>
              <StudioButton icon={ArrowUp} onClick={() => move(-1)} disabled={!canMoveUp}>Move up</StudioButton>
              <StudioButton icon={ArrowDown} onClick={() => move(1)} disabled={!canMoveDown}>Move down</StudioButton>
            </div>
            {canRemove && widget?.state !== "generating" && <StudioButton icon={Trash2} onClick={remove}>Remove {type}</StudioButton>}
          </div>}
        </>}
    </aside>
  );
}
