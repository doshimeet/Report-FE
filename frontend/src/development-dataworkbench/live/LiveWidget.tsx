import { useEffect, useId, useRef, useState } from "react";
import { CircleAlert, Clock, ImagePlus, X } from "lucide-react";
import { cn } from "cn";
import { Segmented } from "@/development-dataworkbench/features/editor/property-ui";

import type { EvidenceRecord } from "@/development-dataworkbench/domain/evidence";
import type { WidgetModel, WidgetPatch } from "@/development-dataworkbench/domain/widget";
import { resolvedSectionStyle } from "@/development-dataworkbench/domain/widget-sections";
import { messages } from "@/development-dataworkbench/platform/messages";
import { InlineText } from "@/development-dataworkbench/features/widget-shell/InlineText";
import { sectionTextClass, sectionTextStyle } from "@/development-dataworkbench/features/widget-shell/section-style";
import { StatisticsBody, StatisticsControls } from "@/development-dataworkbench/features/widgets/widget-statistics";
import {
  getImage,
  uploadImage,
  type ApiWidget,
  type ChartContent,
  type CombinedContent,
  type ElementContent,
  type ImageContent,
  type KpiContent,
  type TextContent,
} from "@/development-dataworkbench/services";
import { useEvidenceStore } from "@/development-dataworkbench/state/evidence-store";
import { ElementView, type ElementPart } from "@/product-viewer/ElementView";
import { ViewerHostProvider, type ViewerHost } from "@/product-viewer/host";
import { WidgetContent } from "@/product-viewer/WidgetContent";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { LIVE, change, evidenceOf, marksOf, openClaim, savedMarks, useLive } from "./backend";
import { ElementDrop } from "./ElementDrop";
import { useElementFocus } from "./element-focus";
import { figureViewOf, useFigureViews, type FigureView } from "./designs";
import { piecesOf, textOf } from "./text";

const m = messages.live;
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

// The chart styles the API offers for a chart, while the report takes edits. The choice is saved there.
export function ChartStyles({ content, onSave }: { content: ChartContent; onSave: (next: ElementContent) => void }) {
  const editable = useLive((state) => state.report?.status === "draft");
  if (!editable || content.allowed_chart_types.length < 2) return null;
  // Shown in Properties only, as a segmented choice (owner request 2026-12-20).
  return (
    <div className="grid gap-1.5">
      <span className="text-sm text-ink-muted">{m.chartType}</span>
      <Segmented
        label={m.chartType}
        options={content.allowed_chart_types.map((type) => ({ value: type, label: m.chartTypes[type] }))}
        value={content.chart_type}
        onChange={(type) => onSave({ ...content, chart_type: type })}
      />
    </div>
  );
}

// Key figures of several economies: the first alone, or one each. A widget built from elements keeps the
// choice in the API, any other in this browser (see designs.ts).
export function FigureViews({ api, view, onSave }: { api: ApiWidget; view: FigureView; onSave: (next: ElementContent) => void }) {
  const setView = useFigureViews((state) => state.setView);
  const editable = useLive((state) => state.report?.status === "draft");
  const content = api.content as KpiContent;
  if (content.items.length < 2 || (content.figures && !editable)) return null;
  return (
    <div role="group" aria-label={m.figureView} data-print-hide className="flex flex-wrap justify-end gap-1 self-end">
      {(["one", "all"] as const).map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === view}
          onClick={() => (content.figures ? onSave({ ...content, figures: option }) : setView(api.id, option))}
          className={cn(
            "nodrag rounded-sm border border-border px-2 py-0.5 text-xs font-semibold",
            option === view ? "bg-primary text-primary-foreground" : "bg-card hover:bg-accent",
            FOCUS
          )}
        >
          {m.figureViews[option]}
        </button>
      ))}
    </div>
  );
}

// The upload button of a picture, under it while the report is a draft.
function ImageUpload({ content, onSave }: { content: ImageContent; onSave: (next: ElementContent) => void }) {
  const [failed, setFailed] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const choose = (file: File | undefined) => {
    if (!file) return;
    setFailed(null);
    setUploading(true);
    uploadImage(file).then(
      (image) => {
        setUploading(false);
        onSave({ ...content, image_id: image.id });
      },
      (error: unknown) => {
        setUploading(false);
        setFailed(error instanceof Error && error.message ? error.message : m.imageFailed);
      }
    );
  };
  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(event) => {
          choose(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="nodrag"
        disabled={uploading}
        onClick={(event) => {
          event.stopPropagation();
          input.current?.click();
        }}
      >
        <ImagePlus aria-hidden />
        {uploading ? m.imageUploading : content.image_id ? m.imageReplace : m.imageChoose}
      </Button>
      {failed ? (
        <p role="alert" className="text-sm text-error">
          {failed}
        </p>
      ) : null}
    </>
  );
}

const wordsOf = (content: TextContent) => content.blocks.map((block) => textOf(block.children)).join("\n\n");

/** Typed words as the API stores them: a blank line starts a paragraph, and a number keeps its claim. */
const blocksOf = (words: string, widgetId: string, before: TextContent): TextContent => ({
  blocks: words.split("\n\n").map((part, index) => ({
    type: before.blocks[index]?.type ?? "paragraph",
    children: piecesOf(part, savedMarks(widgetId, index, part)),
  })),
});

/** The words of a text, typed in place. */
function LiveText({
  widget,
  content,
  bare,
  onSave,
  onDone,
}: {
  widget: WidgetModel;
  content: TextContent;
  bare: boolean;
  onSave: (next: ElementContent) => void;
  onDone?: () => void;
}) {
  const look = resolvedSectionStyle(widget.sections, "content");
  return (
    <InlineText
      value={wordsOf(content)}
      editing
      multiline
      plain={bare}
      label={messages.sections.bodyLabel}
      placeholder={messages.sections.bodyLabel}
      onCommit={(words) => onSave(blocksOf(words, widget.id, content))}
      onDone={onDone}
      className={cn("break-words", sectionTextClass(look))}
      style={sectionTextStyle("content", look)}
    />
  );
}

/** An element as the viewer draws it, with the editor's controls. `onSave` puts its new content in its place. */
function LiveElement({
  editing,
  onSave,
  onDone,
  ...view
}: ElementPart & {
  /** Its text is typed in place. */
  editing: boolean;
  onSave: (next: ElementContent) => void;
  onDone?: () => void;
}) {
  const { widget, api, at, bare } = view;
  const editable = useLive((state) => state.report?.status === "draft");
  const views = useFigureViews((state) => state.views);
  const figures = figureViewOf(api, views);
  if (api.type === "narrative" && editing) {
    return <LiveText widget={widget} content={api.content as TextContent} bare={bare} onSave={onSave} onDone={onDone} />;
  }
  return (
    <>
      {!bare && (api.type === "chart" || api.type === "table") ? (
        <div className="flex flex-wrap items-start justify-between gap-1">
          {/* A chart's style is changed in Properties only (owner request 2026-12-20). */}
          {at === null ? <StatisticsControls widget={widget} /> : null}
        </div>
      ) : null}
      {api.type === "kpi" && !bare ? <FigureViews api={api} view={figures} onSave={onSave} /> : null}
      <ElementView
        {...view}
        figures={figures}
        // A part of a combined widget has no statistics of its own.
        wrap={at === null ? (chart) => <StatisticsBody widget={widget}>{chart}</StatisticsBody> : undefined}
        imageControls={api.type === "image" && editable ? <ImageUpload content={api.content as ImageContent} onSave={onSave} /> : undefined}
      />
    </>
  );
}

/** The combined content with one element's content changed. */
export const withElement = (content: CombinedContent, at: number, next: ElementContent): CombinedContent => ({
  elements: content.elements.map((element, index) => (index === at ? { ...element, content: next } : element)),
});

/** The pictures and the evidence of the workbench. */
const HOST: ViewerHost = { loadImage: getImage, openClaim };

// The content of a widget the API made, once it has data: the viewer's, with the editor's controls. Until
// then the frame shows its plan and its state.
export function LiveWidgetBody({
  widget,
  editing = false,
  bare = false,
  onDone,
}: {
  widget: WidgetModel;
  editing?: boolean;
  bare?: boolean;
  onDone?: () => void;
}) {
  const claims = useLive((state) => state.report?.claims);
  const focus = useElementFocus((state) => state.focus);
  const pick = useElementFocus((state) => state.pick);
  if (!("api" in widget.content)) return null;
  const { api } = widget.content;
  if (!api.content) return null;
  const combined = api.type === "combined" ? (api.content as CombinedContent) : null;
  const save = (at: number | null, next: ElementContent) =>
    change(api.id, { content: combined && at !== null ? withElement(combined, at, next) : next });
  // A click picks the element, so Properties shows its own settings. The keyboard way is its row in
  // Properties (R-21). Picked, it has an outline and data-picked, not only a colour (R-20).
  const elementProps = (at: number) => {
    const picked = focus?.widgetId === widget.id && focus.at === at;
    return {
      "data-picked": picked ? "" : undefined,
      onClick: () => pick(widget.id, at),
      className: picked ? "outline-2 outline-offset-4 outline-chosen outline-dashed" : undefined,
    };
  };
  return (
    <ViewerHostProvider value={HOST}>
      <ElementDrop api={api} items={combined ? combined.elements : [{}]}>
        <WidgetContent
          widget={widget}
          claims={claims}
          bare={bare}
          elementProps={elementProps}
          renderElement={(part) => (
            <LiveElement {...part} editing={editing} onDone={onDone} onSave={(next) => save(part.at, next)} />
          )}
        />
      </ElementDrop>
    </ViewerHostProvider>
  );
}

/** What a single element offers: the styles of a chart, or how many figures show. `charts` false leaves
 *  the chart styles out, as in the element's menu: they are in Properties only (owner request 2026-12-20). */
export function ElementTools({ widget, charts = true }: { widget: WidgetModel; charts?: boolean }) {
  const views = useFigureViews((state) => state.views);
  if (!("api" in widget.content)) return null;
  const { api } = widget.content;
  const save = (next: ElementContent) => change(api.id, { content: next });
  if (api.type === "chart" && api.content && charts) return <ChartStyles content={api.content as ChartContent} onSave={save} />;
  if (api.type === "kpi" && api.content) return <FigureViews api={api} view={figureViewOf(api, views)} onSave={save} />;
  return null;
}

/** The words of a text, or of a text in a combined widget. */
export function TextEditor({ widgetId, content, onSave }: { widgetId: string; content: TextContent; onSave: (next: TextContent) => void }) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{m.text}</Label>
      <Textarea
        id={id}
        rows={7}
        value={wordsOf(content)}
        onChange={(event) => onSave(blocksOf(event.target.value, widgetId, content))}
      />
      <p className="text-xs text-muted-foreground">{m.numbersHint}</p>
    </div>
  );
}

export function AltEditor({ content, onSave }: { content: ImageContent; onSave: (next: ImageContent) => void }) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{m.imageAlt}</Label>
      <Textarea
        id={id}
        rows={3}
        maxLength={500}
        value={content.alt}
        onChange={(event) => onSave({ ...content, alt: event.target.value })}
      />
      <p className="text-xs text-muted-foreground">{m.imageAltHint}</p>
    </div>
  );
}

function InsightEditor({ api, onSave }: { api: ApiWidget; onSave: (next: ApiWidget["insight"]) => void }) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{m.insight}</Label>
      <Textarea
        id={id}
        rows={3}
        value={textOf(api.insight?.children ?? [])}
        onChange={(event) => onSave({ children: piecesOf(event.target.value, savedMarks(api.id, "insight")) })}
      />
      <p className="text-xs text-muted-foreground">{m.numbersHint}</p>
    </div>
  );
}

// What the author may change besides the title: the text of a text widget, the insight of the others. A
// combined widget offers the texts and the pictures in it, and an insight when it has no text of its own.
export function LiveWidgetEditor({
  widget,
  onChange,
}: {
  widget: WidgetModel;
  onChange: (patch: WidgetPatch) => void;
}) {
  if (!("api" in widget.content)) return null;
  const { kind, api } = widget.content;
  if (!api.content) return null;
  const set = (next: Partial<ApiWidget>) => onChange({ content: { kind, api: { ...api, ...next } } });
  if (api.type === "narrative") {
    return <TextEditor widgetId={api.id} content={api.content as TextContent} onSave={(content) => set({ content })} />;
  }
  if (api.type === "image") return <AltEditor content={api.content as ImageContent} onSave={(content) => set({ content })} />;
  const insight = <InsightEditor api={api} onSave={(next) => set({ insight: next })} />;
  if (api.type !== "combined") return insight;
  const combined = api.content as CombinedContent;
  return (
    <div className="grid gap-4">
      {combined.elements.map((element, index) => {
        const save = (next: ElementContent) => set({ content: withElement(combined, index, next) });
        if (element.type === "narrative") {
          return <TextEditor key={index} widgetId={api.id} content={element.content as TextContent} onSave={save} />;
        }
        return element.type === "image" ? <AltEditor key={index} content={element.content as ImageContent} onSave={save} /> : null;
      })}
      {combined.elements.some((element) => element.type === "narrative") ? null : insight}
    </div>
  );
}

/**
 * The evidence of the number that was pressed, or of the first number of the widget. Undefined for
 * a widget the API did not make, null until the claim is there.
 */
export function useLiveEvidence(widget: WidgetModel | undefined): EvidenceRecord | null | undefined {
  const pressed = useLive((state) => state.claimId);
  const [found, setFound] = useState<{ claimId: string; record: EvidenceRecord } | null>(null);
  const api = widget && "api" in widget.content ? widget.content.api : undefined;
  // A number pressed in another widget is not this widget's evidence.
  const own = api ? marksOf([api.content, api.insight]) : [];
  const claimId = pressed && own.some((mark) => mark.claim === pressed) ? pressed : own[0]?.claim;
  const widgetId = widget?.id;
  const title = widget?.title ?? "";
  useEffect(() => {
    if (!claimId || !widgetId) return;
    let current = true;
    evidenceOf(claimId, widgetId, title).then(
      (record) => {
        if (current) setFound({ claimId, record });
      },
      () => {
        if (!current) return;
        // The panel stays shut and says why. Pressing the number again tries again.
        useLive.setState({ notice: m.evidenceFailed, claimId: null });
        useEvidenceStore.getState().close();
      }
    );
    return () => {
      current = false;
    };
  }, [claimId, widgetId, title]);
  if (!api) return undefined;
  return found && found.claimId === claimId ? found.record : null;
}

// What could not be done, at the top of the screen until it is dismissed. A job that waits to start is said
// in the same place, politely, until it starts.
export function LiveNotice() {
  const notice = useLive((state) => state.notice);
  const waiting = useLive((state) => state.waiting);
  if (!LIVE) return null;
  return (
    <div
      data-print-hide
      className="pointer-events-none fixed inset-x-4 top-4 z-[100] mx-auto flex w-fit max-w-2xl flex-col items-center gap-2"
    >
      {/* Always there, so its text is read out when it comes. */}
      <div role="status">
        {waiting ? (
          <p className="pointer-events-auto flex items-start gap-3 rounded-lg border border-border bg-card px-4 py-3 text-sm shadow-md">
            <Clock aria-hidden className="mt-0.5 size-4 shrink-0" />
            {m.waiting}
          </p>
        ) : null}
      </div>
      {notice ? (
        <div
          role="alert"
          className="pointer-events-auto flex items-start gap-3 rounded-lg border border-error-icon bg-error-bg px-4 py-3 text-sm text-error shadow-md"
        >
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>{notice}</span>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={m.dismiss}
            onClick={() => useLive.setState({ notice: null })}
            className={FOCUS}
          >
            <X aria-hidden />
          </Button>
        </div>
      ) : null}
    </div>
  );
}
