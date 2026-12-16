import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import {
  ArrowLeft, ArrowUpRight, Check, ChevronLeft, ChevronRight, CircleAlert, Eye, FileText, Grid2X2, Layers,
  ListTree, PanelLeft, PanelRight, Plus, Rocket, Sparkles, X,
} from "lucide-react";

import { publishedReportPath, ROUTES } from "@/atlas/platform/routes";
import {
  publishReport, reportError, retryOutline, retryWidget, startGeneration, waitForJob,
  type CanvasAppearance, type CanvasBox, type LayoutGroup, type WidgetEdit,
} from "@/atlas/services/report-document";
import type { ApiJob } from "@/atlas/services/types";

import { DocumentPages } from "./DocumentPages";
import { Inspector } from "./Inspector";
import { InsertLibrary } from "./InsertLibrary";
import { ReportOutline } from "./ReportOutline";
import { OpenReportCanvas } from "./OpenReportCanvas";
import { CANVAS_PAD, canvasItems, clampBox, commitCanvasMove, insertBox, insertCanvasWidget, isPageWidget, looseSection, nextCanvasPosition, pageForDrop, pageInsertionPoint, resizeCanvasItem, sectionBoxForPage, type CanvasTarget } from "./canvas-geometry";
import { IconButton, StudioBrand, StudioButton } from "./StudioChrome";
import {
  activeGroup, groupDefault, initialPlacement, locate, moveItem, nodeId, relativeMove, sectionDefault,
  usesSeparateText, widgetNames, type Destination, type DragItem, type InsertKind,
} from "./layout";
import { useReportDocument } from "./useReportDocument";
import { graphicContent, graphics, isGraphicInsert } from "./report-graphics";
import styles from "./studio.module.css";

type JobAction = "generate" | "outline" | "retry" | "publish";

export function ReportEditor({ id }: { id: string }) {
  const router = useRouter();
  const state = useReportDocument(id);
  const { report, layout, widgets } = state;
  const [pageId, setPageId] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [tab, setTab] = useState<"outline" | "insert">("outline");
  const [display, setDisplay] = useState<"canvas" | "overview" | "preview">("canvas");
  const [showPanels, setShowPanels] = useState({ left: true, right: true });
  const [drag, setDrag] = useState<DragItem | null>(null);
  const [job, setJob] = useState<ApiJob | null>(null);
  const [action, setAction] = useState<JobAction | null>(null);
  const [actionError, setActionError] = useState("");
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [focus, setFocus] = useState<{ id: string; revision: number } | null>(null);

  const serverWorking = report?.status === "planning" || report?.status === "generating" ||
    report?.pages.some(({ widgets }) => widgets.some(({ state }) => state === "generating"));
  useEffect(() => {
    const initial = window.innerWidth;
    setShowPanels({ left: initial > 680, right: initial > 950 });
  }, []);

  useEffect(() => {
    if (!serverWorking || action) return;
    const abort = new AbortController();
    const interval = window.setInterval(() => void state.read(abort.signal), 2200);
    return () => { abort.abort(); window.clearInterval(interval); };
  }, [serverWorking, action, state.read]);

  useEffect(() => {
    if (report) sessionStorage.setItem("knowledge-engine-active-report", report.id);
  }, [report?.id]);

  if (!layout || !report) return <div className={styles.studio}><StudioBrand />
    <main className={styles.emptyPage} id="main">
      <h1>Report editor</h1>
      {state.error ? <><p role="alert">{state.error}</p><StudioButton onClick={() => void state.read()}>Retry</StudioButton></> :
        <p role="status" className={styles.running}>Loading report…</p>}
    </main></div>;

  const page = layout.pages.find(({ id }) => id === pageId) ?? layout.pages[0];
  const selection = locate(layout, selected.at(-1) ?? null);
  const widget = selection?.type === "widget" ? widgets.get(selection.node.id) : undefined;
  const editable = !action && (report.status === "outline" || report.status === "draft");
  const group = activeGroup(page, selection);
  const canInsertData = report.intake.economies.length > 0 && report.intake.indicators.length > 0;
  const planned = [...widgets.values()].some((item) => item.type !== "studio" && item.state === "planned");
  const failed = [...widgets.values()].some((item) => item.state === "failed");
  const published = report.status === "finalised" ? report.current_version : null;
  const geometry = canvasItems(layout);
  const visibleWidgets = geometry.flatMap((item) => {
    const visible = widgets.get(item.id);
    return item.type === "widget" && visible && visible.state !== "hidden" ? [visible] : [];
  });
  const pageWidgets = layout.pages.filter((page) => isPageWidget(layout, page));
  const documentMode = layout.outputLayout === "document";
  const documentPreview = documentMode && display === "preview";
  const pageIndex = Math.max(0, pageWidgets.findIndex(({ id }) => id === page?.id));
  const groups = layout.pages.flatMap(({ sections }) => sections.filter(({ loose, hidden }) => !loose && !hidden)
    .flatMap((section) => section.groups.map(({ id, title }) => ({ id, label: `${section.title} / ${title}` }))));

  function reveal(id: string) {
    setDisplay((current) => current === "preview" ? current : "canvas");
    setFocus((last) => ({ id, revision: (last?.revision ?? 0) + 1 }));
  }

  function select(id: string | null, multiple = false, show = false) {
    if (id === null) { setSelected([]); return; }
    const next = locate(layout!, id);
    if (!next) return;
    setPageId(next.page.id);
    setSelected((items) => multiple && next.type === "widget"
      ? items.includes(id) ? items.filter((item) => item !== id) : [...items.filter((item) => locate(layout!, item)?.type === "widget"), id]
      : [id]);
    if (show) reveal(id);
  }

  function add(kind: InsertKind, target?: CanvasTarget, moveSavedText = false) {
    if (!editable || (!canInsertData && (kind === "kpi" || kind === "chart" || kind === "table"))) return;
    const destination = target ? locate(layout!, target.parent) : undefined;
    const activePage = destination?.page ?? page ?? { id: nodeId("pg"), title: "Open canvas", sections: [] };
    if (kind === "page") {
      const id = nodeId("pg");
      const frame = insertBox("page", target?.world ?? nextCanvasPosition(layout!));
      const before = target?.before ?? (documentMode && target?.world ? geometry.find(({ type, box }) =>
        type === "page" && target.world!.y < box.y + box.height / 2)?.id : undefined);
      state.update((doc) => {
        const next = { id, title: `Page ${doc.pages.length + 1}`, frame: clampBox(frame), sections: [] };
        const at = doc.pages.findIndex(({ id }) => id === before);
        doc.pages.splice(at < 0 ? doc.pages.length : at, 0, next);
      });
      setPageId(id);
      setSelected([id]);
      setTab("outline");
      reveal(id);
      return;
    }
    const here = target?.world ?? pageInsertionPoint(layout!, activePage);
    const section = destination?.type === "section" ? destination.section :
      !target && selection && "section" in selection && !selection.section.loose ? selection.section : undefined;
    if (kind === "section" || kind === "group") {
      const container = sectionDefault(kind === "section" ? "Section" : "Widget section");
      container.groups[0].layout = "free";
      const hostBox = geometry.find(({ id }) => id === section?.id)?.box;
      const group = { ...groupDefault(undefined, "Widget group"), layout: "free" as const,
        box: target?.world && hostBox ? { x: Math.max(0, here.x - hostBox.x), y: Math.max(0, here.y - hostBox.y), width: 240, height: 110 } : undefined };
      let currentPageId = activePage.id;
      state.update((doc) => {
        if (!doc.pages.length) doc.pages.push(activePage);
        const current = pageForDrop(doc, doc.pages.find(({ id }) => id === activePage.id)!, target);
        currentPageId = current.id;
        container.box = sectionBoxForPage(geometry, current, insertBox("section", here));
        const host = section ? locate(doc, section.id) : undefined;
        if (kind === "group" && host?.type === "section") {
          const before = host.section.groups.findIndex(({ id }) => id === target?.before);
          host.section.groups.splice(before < 0 ? host.section.groups.length : before, 0, group);
        } else {
          const before = current.sections.findIndex(({ id }) => id === target?.before);
          current.sections.splice(before < 0 ? current.sections.length : before, 0, container);
        }
      });
      setPageId(currentPageId);
      setSelected([kind === "group" && section ? group.id : container.id]);
      reveal(kind === "group" && section ? group.id : container.id);
      return;
    }

    const graphic = isGraphicInsert(kind);
    const type = graphic ? "studio" : kind === "heading" || kind === "divider" ? "narrative" : kind;
    const id = nodeId("wid");
    const placement = initialPlacement(id, type, 6);
    const size = insertBox(kind, here);
    placement.height = Math.max(96, size.height);
    if (graphic) placement.appearance = { padding: 0, show_title: false };
    const title = graphic ? graphics[kind].title : kind === "heading" ? "Heading" : kind === "divider" ? "Divider" : widgetNames[type];
    const dataWidget = !target && kind === "narrative" && usesSeparateText(widget) ? widget : undefined;
    const savedText = moveSavedText ? dataWidget?.insight?.children : undefined;
    const edit: WidgetEdit = { id, type, title };
    if (graphic) edit.studio = graphicContent(kind);
    if (type === "narrative") edit.rich_text = { format: "richtext", blocks: kind === "divider" ? [{ type: "rule", children: [] }]
      : kind === "heading" ? [{ type: "heading1", children: [{ text: "Heading" }] }]
        : savedText?.length ? [{ type: "paragraph", children: savedText }] : [] };
    const edits: WidgetEdit[] = [edit];
    if (dataWidget && savedText?.length) edits.push({ id: dataWidget.id, type: dataWidget.type, finding: "" });
    const groupTarget = selection && "group" in selection && !selection.section.loose ? selection.group : section?.groups[0];
    state.update((doc) => {
      if (!doc.pages.length) doc.pages.push(activePage);
      const holder = doc.pages.find(({ id }) => id === activePage.id)!;
      const dataPlacement = dataWidget ? locate(doc, dataWidget.id) : undefined;
      if (dataWidget && dataPlacement?.type === "widget" && dataPlacement.section.loose) {
        dataPlacement.section.loose = false;
        dataPlacement.section.title = `${widgetNames[dataWidget.type]} and text`;
      }
      insertCanvasWidget(doc, holder, placement, target ?? {
        parent: dataPlacement?.type === "widget" ? dataPlacement.group.id :
          groupTarget?.id ?? (isPageWidget(doc, holder) ? holder.id : "canvas"), box: size,
      });
    }, edits);
    setPageId(activePage.id);
    setSelected([id]);
    reveal(id);
  }

  function moveOnCanvas(id: string, destination: CanvasTarget) {
    if (!editable) return;
    state.update((doc) => commitCanvasMove(doc, id, destination));
    const parent = locate(layout!, destination.parent);
    if (parent) setPageId(parent.page.id);
    setSelected([id]);
  }

  function move(id: string, destination: Destination) {
    if (!editable) return;
    const current = locate(layout!, id);
    const next = locate(layout!, destination.parent);
    if (current?.type === "widget" && (next?.type === "section" ||
       next?.type === "page" && (next.page.id !== current.page.id || !current.section.loose) ||
       next?.type === "group" && current.group.id !== next.group.id)) {
      const item = geometry.find((item) => item.id === id);
      const group = geometry.find((item) => item.id === next.node.id);
      if (item && group) {
        const held = next.type === "section" || next.type === "group" && next.group.widgets.length > 0;
        const position = next.type === "page" ? pageInsertionPoint(layout!, next.page) :
          { x: group.box.x, y: group.box.y + (held ? group.box.height + 12 : 0) };
        const pos = { ...item.box, ...position };
        moveOnCanvas(id, { ...destination, box: pos, world: pos });
        return;
      }
    }
    if (current?.type === "section" && next?.type === "page" && current.page !== next.page) {
      const item = geometry.find((item) => item.id === id);
      if (item) {
        const position = pageInsertionPoint(layout!, next.page);
        state.update((doc) => {
          commitCanvasMove(doc, id, { ...destination, box: { ...item.box, ...position }, world: position });
          if (destination.before) moveItem(doc, id, destination);
        });
        setPageId(next.page.id);
        setSelected([id]);
        return;
      }
    }
    state.update((doc) => moveItem(doc, id, destination));
    if (next) setPageId(next.page.id);
    setSelected([id]);
  }

  function moveRelative(id: string, direction: -1 | 1, cross: boolean) {
    const target = relativeMove(layout!, id, direction, cross);
    if (target) move(id, target);
  }

  function rename(title: string) {
    if (!editable || !selection) return;
    if (widget) state.update(() => {}, { id: widget.id, type: widget.type, title });
    else state.update((doc) => {
      const found = locate(doc, selection.node.id);
      if (found && "title" in found.node) found.node.title = title;
    });
  }

  function resize(id: string, size: Partial<CanvasBox>) {
    if (editable) state.update((doc) => resizeCanvasItem(doc, id, size));
  }

  function appearance(patch: Partial<CanvasAppearance>) {
    if (!editable || !selection) return;
    state.update((doc) => {
      const found = locate(doc, selection.node.id);
      if (found?.type === "widget" || found?.type === "section") {
        if (found.type === "section" && "padding" in patch) {
          const delta = (patch.padding ?? CANVAS_PAD) - (found.section.appearance?.padding ?? CANVAS_PAD);
          for (const group of found.section.groups) {
            if (group.box) group.box = clampBox({ ...group.box, x: group.box.x + delta, y: group.box.y + delta });
          }
        }
        found.node.appearance = { ...found.node.appearance, ...patch };
      }
    });
  }

  function changeLayout(mode: LayoutGroup["layout"]) {
    if (!group || !editable) return;
    state.update((doc) => {
      const found = locate(doc, selection?.type === "section" ? selection.node.id : group.id);
      const groups = found?.type === "section" ? found.section.groups : found?.type === "group" ? [found.group] : [];
      const current = canvasItems(doc);
      for (const group of groups) {
        const holder = current.find(({ id }) => id === group.id);
        if (mode === "free" && holder) {
          for (const item of group.widgets) {
            const box = current.find(({ id }) => id === item.id)?.box;
            if (box) item.box = { ...box, x: box.x - holder.box.x, y: box.y - holder.box.y };
          }
        }
        if (mode === "columns") {
          for (const item of group.widgets) {
            item.width = 6;
            if (item.box && holder) item.box.width = Math.max(48, Math.floor((holder.box.width - 14) / 2));
          }
        }
        group.layout = mode;
      }
    });
  }

  function groupSelected() {
    if (!editable || !page || selected.length < 2) return;
    const chosen = geometry.filter(({ id, type }) => type === "widget" && selected.includes(id));
    if (chosen.length < 2) return;
    const x = Math.min(...chosen.map(({ box }) => box.x));
    const y = Math.min(...chosen.map(({ box }) => box.y));
    const width = Math.max(...chosen.map(({ box }) => box.x + box.width)) - x;
    const height = Math.max(...chosen.map(({ box }) => box.y + box.height)) - y;
    const field = { ...groupDefault(undefined, "Widget group"), layout: "free" as const, box: clampBox({ x: 20, y: 20, width, height }) };
    const section = chosen[0].section;
    if (chosen.some((item) => item.page.id !== chosen[0].page.id) && chosen.some(({ page }) => isPageWidget(layout!, page))) {
      setActionError("Move the widgets onto the same page before grouping them.");
      return;
    }
    const frame = { ...sectionDefault("Widget section"), box: sectionBoxForPage(geometry, page,
      { x: x - 20, y: y - 20, width: width + 40, height: height + 40 }), groups: [field] };
    state.update((doc) => {
      const holder = doc.pages.find(({ id }) => id === page.id)!;
      const same = section && !section.loose && chosen.every((item) => item.section?.id === section.id);
      const host = same ? locate(doc, section.id) : null;
      for (const item of chosen) {
        const found = locate(doc, item.id);
        if (found?.type !== "widget") continue;
        field.widgets.push({ ...found.node, box: { ...item.box, x: item.box.x - x, y: item.box.y - y } });
        found.group.widgets = found.group.widgets.filter(({ id }) => id !== item.id);
        if (found.section.loose) found.page.sections = found.page.sections.filter(({ id }) => id !== found.section.id);
      }
      const hostBox = geometry.find(({ id }) => id === host?.node.id)?.box;
      if (host?.type === "section" && hostBox) {
        field.box.x = x - hostBox.x;
        field.box.y = y - hostBox.y;
        host.section.groups = [...host.section.groups.filter(({ widgets }) => widgets.length), field];
      } else holder.sections.push(frame);
    });
    setSelected([field.id]);
  }

  function ungroup() {
    if (!editable || selection?.type !== "group") return;
    const at = selection.group.id;
    state.update((doc) => {
      const found = locate(doc, at);
      if (found?.type !== "group") return;
      const loose = found.group.widgets.flatMap((widget) => {
        const box = geometry.find(({ id }) => id === widget.id)?.box;
        return box ? [looseSection(widget, sectionBoxForPage(geometry, found.page, box))] : [];
      });
      found.section.groups = found.section.groups.filter(({ id }) => id !== at);
      const index = found.page.sections.indexOf(found.section);
      found.page.sections.splice(index + (found.section.groups.length ? 1 : 0), found.section.groups.length ? 0 : 1, ...loose);
    });
    setSelected([]);
  }

  function removeSelected() {
    if (!editable || !selection || selection.type === "page" && layout!.pages.length <= 1) return;
    const name = widget?.title ?? ("title" in selection.node ? selection.node.title : "widget");
    if (!window.confirm(`Remove “${name}” from this report?`)) return;
    const sections = selection.type === "page" ? selection.page.sections :
      selection.type === "section" ? [selection.section] : [];
    const removed = selection.type === "widget" ? [selection.node.id] : selection.type === "group"
      ? selection.group.widgets.map(({ id }) => id) :
        sections.flatMap(({ groups }) => groups.flatMap(({ widgets }) => widgets.map(({ id }) => id)));
    state.update((doc) => {
      const found = locate(doc, selection.node.id);
      if (found?.type === "page") doc.pages = doc.pages.filter(({ id }) => id !== found.page.id);
      else if (found?.type === "widget" && !found.section.loose) found.group.widgets = found.group.widgets.filter(({ id }) => id !== found.node.id);
      else if (found?.type === "section" || found?.type === "widget") found.page.sections = found.page.sections.filter(({ id }) => id !== found.section.id);
      else if (found?.type === "group") {
        found.section.groups = found.section.groups.filter(({ id }) => id !== found.node.id);
        if (!found.section.groups.length) found.section.groups.push(groupDefault());
      }
    }, undefined, removed);
    setSelected([]);
  }

  function beginDrag(item: DragItem, transfer: DataTransfer) {
    transfer.setData("text/plain", item.kind === "move" ? item.id : item.type);
    transfer.effectAllowed = item.kind === "move" ? "move" : "copy";
    setDrag(item);
  }

  function drop(target: CanvasTarget) {
    if (!drag) return;
    if (drag.kind === "insert") add(drag.type, target);
    else if (target.box) moveOnCanvas(drag.id, target);
    else move(drag.id, target);
    setDrag(null);
  }

  function showInsert() {
    setTab("insert");
    setShowPanels((value) => ({ ...value, left: true }));
  }

  async function run(next: JobAction, widgetId?: string) {
    if (action || !report) return;
    setAction(next);
    setActionError("");
    try {
      if (!(await state.flush())) return;
      if (next === "publish") {
        const version = await publishReport(report.id);
        await router.push(publishedReportPath(version.id));
        return;
      }
      const accepted = next === "outline" ? await retryOutline(report.id) :
        next === "retry" && widgetId ? await retryWidget(widgetId) : await startGeneration(report.id);
      await waitForJob(accepted.job_id, async (value) => {
        setJob(value);
        if (value.status === "running") await state.read();
      });
      await state.read();
    } catch (cause) {
      setActionError(reportError(cause, "The action could not finish. Try again."));
      await state.read();
    } finally {
      setAction(null);
      setConfirmPublish(false);
      setJob(null);
    }
  }

  const running = new Set(job?.widgets?.filter(({ state }) => state === "generating").map(({ widget_id }) => widget_id));
  const names = [selection && isPageWidget(layout, selection.page) ? selection.page.title : null, selection && "section" in selection && !selection.section.loose ? selection.section.title : null,
    selection?.type === "group" ? selection.group.title : null, widget?.title].filter(Boolean);
  const error = state.error || actionError;
  const edit = (patch: Partial<WidgetEdit>) => {
    if (editable && widget) state.update(() => {}, { id: widget.id, type: widget.type, ...patch });
  };

  return <div className={`${styles.studio} ${styles.editor}`}>
      <StudioBrand beforeNavigate={state.flush} />
      <header className={styles.editorHeader}>
        <div className={styles.documentTitle}>
          <Link href={ROUTES.reports} className={styles.iconButton} aria-label="Back to reports"
            onClick={(event) => { event.preventDefault(); void state.flush().then((saved) => { if (saved) void router.push(ROUTES.reports); }); }}>
            <ArrowLeft size={16} />
          </Link>
          <div className={styles.documentIcon}><FileText size={18} /></div>
          <div><h1 title={layout.title}>{layout.title}</h1>
            <div className={styles.documentMeta}><span>{report.status === "outline" ? "Outline" : report.status === "finalised" ? "Published" : "Report draft"}</span>
              <span aria-live="polite" className={styles.saveStatus}>
                {state.saveState === "saved" ? <Check size={12} /> : state.saveState === "error" ? <CircleAlert size={12} /> : <i className={styles.statusDot} />}
                {state.saveState === "saved" ? "Saved" : state.saveState === "error" ? "Save failed" : "Saving"}
              </span>
            </div>
          </div>
        </div>
        <div className={styles.editorActions}>
          <StudioButton icon={Eye} aria-pressed={display === "preview"}
            onClick={() => setDisplay((current) => current === "preview" ? "canvas" : "preview")}>Preview
          </StudioButton>
          {published ? <Link className={`${styles.button} ${styles.primary}`} href={publishedReportPath(published.id)}>View published<ArrowUpRight size={15} /></Link> :
            report.status === "intake" ? <StudioButton primary icon={Sparkles} disabled={!!action} onClick={() => void run("outline")}>Retry outline</StudioButton> :
              report.status === "outline" || planned || report.status === "generating"
                ? <StudioButton primary icon={Sparkles} disabled={!!(action || serverWorking)} onClick={() => void run("generate")}>
                  {report.status === "generating" || action === "generate" ? "Generating…" : "Generate report"}</StudioButton>
                : <StudioButton primary icon={Rocket} disabled={!!(action || serverWorking) || report.status !== "draft"}
                  onClick={() => setConfirmPublish(true)}>Publish</StudioButton>}
        </div>
      </header>
      {(error || action || serverWorking || confirmPublish) && <div className={styles.messageBar}>
        {error && <div className={styles.error} role="alert"><CircleAlert size={15} />{error}
          {state.saveState === "error" && (state.conflict ?
            <StudioButton onClick={() => { if (window.confirm("Discard unsaved edits and load the saved report?")) void state.reloadSaved(); }}>Load saved report</StudioButton> :
            <StudioButton onClick={() => void state.flush()}>Retry save</StudioButton>)}
          {actionError && <IconButton label="Dismiss message" icon={X} onClick={() => setActionError("")} />}
        </div>}
        {(action || serverWorking) && <p className={styles.running} role="status">
          {action === "publish" ? "Publishing report…" : action === "outline" || report.status === "planning" ? "Creating outline…" :
            action === "retry" ? "Retrying widget…" : "Generating report content…"}
          {job?.progress ? ` ${job.progress.done} of ${job.progress.total} complete.` : ""}
        </p>}
        {confirmPublish && !action && <div className={styles.publishPrompt}>
          <span>{failed ? "Some data widgets did not load. Publish this version with those messages?" : "Publish this saved version as a read-only report?"}</span>
          <StudioButton onClick={() => setConfirmPublish(false)}>Cancel</StudioButton>
          <StudioButton primary icon={Rocket} onClick={() => void run("publish")}>Publish version</StudioButton>
        </div>}
      </div>}
      <div className={styles.workspace} data-left={showPanels.left} data-right={showPanels.right}>
        {showPanels.left && <aside className={styles.sidebar} aria-label="Editor tools">
          <div className={styles.sidebarTabs} role="group" aria-label="Editor tools">
            <button type="button" aria-pressed={tab === "outline"} onClick={() => setTab("outline")}><ListTree size={16} />Outline</button>
            {editable && <button type="button" aria-pressed={tab === "insert"} onClick={() => setTab("insert")}><Plus size={17} />Insert</button>}
          </div>
          {tab === "insert" && editable ? <InsertLibrary dataReady={canInsertData} add={add} startDrag={beginDrag} stopDrag={() => setDrag(null)} /> :
            <ReportOutline layout={layout} widgets={widgets} selected={selected}
              onSelect={(id, multiple) => select(id, multiple, true)}
              editing={editable ? { drag, onAdd: () => add(documentMode ? "page" : "section"),
                onDrag: beginDrag, onEnd: () => setDrag(null), onDrop: drop, onMove: moveRelative } : undefined} />}
        </aside>}
        <main className={styles.canvasArea} id="main">
          <div className={styles.canvasBar}>
            <div className={styles.canvasBarGroup}>
              <IconButton label={showPanels.left ? "Hide outline" : "Show outline"} icon={PanelLeft}
                onClick={() => setShowPanels((value) => ({ ...value, left: !value.left }))} />
              <div className={styles.viewSwitch} role="group" aria-label="Canvas view">
                <button aria-pressed={display === "canvas"} type="button" onClick={() => setDisplay("canvas")}><FileText size={14} />{documentMode ? "Pages" : "Canvas"}</button>
                <button aria-pressed={display === "overview"} type="button" onClick={() => setDisplay("overview")}><Grid2X2 size={14} />Overview</button>
              </div>
            </div>
            <div className={styles.canvasBarGroup}>
              {editable && <StudioButton icon={Plus} onClick={() => showInsert()}>Insert</StudioButton>}
              <IconButton label={showPanels.right ? "Hide properties" : "Show properties"} icon={PanelRight}
                onClick={() => setShowPanels((value) => ({ ...value, right: !value.right }))} />
            </div>
          </div>
          <div className={styles.canvasView}>
            <div className={styles.canvasSurface} data-preview-hidden={documentPreview || undefined} inert={documentPreview || undefined}>
              <OpenReportCanvas report={report} layout={layout} widgets={widgets} focus={display === "preview" ? null : focus}
                overview={display === "overview"} selectedView={display === "preview" ? null : selected.at(-1)}
                surface={display === "preview" && !documentPreview ? "reader" : "editor"}
                editing={editable && display !== "preview" ? {
                  selected, select, drag, drop, move: moveOnCanvas, resize,
                  editText: (id, richText) => state.update(() => {}, { id, type: "narrative", rich_text: richText }),
                  insert: showInsert, retry: (id) => void run("retry", id), running,
                } : undefined} />
            </div>
            {documentPreview && <DocumentPages layout={layout} widgets={widgets} claims={report.claims} inEditor initialPage={page?.id} />}
          </div>
          <footer className={styles.canvasFooter}>
            <div className={styles.canvasTrail} aria-label="Current selection"><Layers size={14} />
              {names.length ? names.map((name, index) => <span key={index}>{index > 0 && <ChevronRight size={12} />}{name}</span>) :
                <span>Report canvas</span>}
            </div>
            {pageWidgets.length > 0 ? <div className={styles.canvasBarGroup} aria-label="Page navigation">
              <IconButton icon={ChevronLeft} label="Previous page" disabled={pageIndex === 0}
                onClick={() => select(pageWidgets[pageIndex - 1]?.id ?? null, false, true)} />
              <span className={styles.counter}>Page {pageIndex + 1} of {pageWidgets.length}</span>
              <IconButton icon={ChevronRight} label="Next page" disabled={pageIndex >= pageWidgets.length - 1}
                onClick={() => select(pageWidgets[pageIndex + 1]?.id ?? null, false, true)} />
            </div> : <span className={styles.counter}>{geometry.filter(({ type }) => type === "widget").length} widgets</span>}
          </footer>
        </main>
        {showPanels.right && <Inspector selection={selection} widget={widget} report={report}
          editable={editable} selectedCount={selected.length} onClose={() => setShowPanels((value) => ({ ...value, right: false }))}
          reportTitle={layout.title} documentMode={documentMode} canRemove={selection?.type !== "page" || layout.pages.length > 1} box={geometry.find(({ id }) => id === selection?.node.id)?.box}
          visibleWidgets={visibleWidgets} onSelectWidget={(id) => select(id, false, true)}
          retryData={() => { if (widget) void run("retry", widget.id); }} running={Boolean(widget && running.has(widget.id))}
          rename={rename} renameReport={(title) => state.update((doc) => { doc.title = title; })}
          edit={edit} addTextToGroup={() => add("narrative", undefined, true)}
          remove={removeSelected} setLayout={changeLayout} appearance={appearance}
          resize={(size) => { if (selection) resize(selection.node.id, size); }}
          autoSize={(enabled) => {
            if (selection?.type !== "section") return;
            state.update((doc) => {
              const found = locate(doc, selection.node.id);
              if (found?.type === "section") found.section.auto_fit = enabled;
            });
          }}
          move={(direction) => { if (selection) moveRelative(selection.node.id, direction, false); }}
          moveTo={(id) => { if (selection) move(selection.node.id, { parent: id }); }} groups={groups}
          groupSelected={groupSelected} ungroup={ungroup} canUngroup={selection?.type === "group" && selection.node.widgets.length > 1}
          canMoveUp={!!(selection && relativeMove(layout, selection.node.id, -1, false))}
          canMoveDown={!!(selection && relativeMove(layout, selection.node.id, 1, false))} />}
      </div>
  </div>;
}
