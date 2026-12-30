import { useId, useRef, useState } from "react";
import { ImagePlus, LoaderCircle, Trash2 } from "lucide-react";

import type { ImageFit, WidgetModel, WidgetPatch } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "cn";

import { IMAGE_TYPES, readImageFile } from "./image-file";

const m = messages.image;

// The image widget (owner request 2026-12-13). The picture fills the content box, whole or cropped
// (Fit). With none yet, the card offers "Choose an image" in place; Properties can replace or remove
// it and holds the alt text (R-01). The print copy, and so every download, draws the same <img>.

/** Picks a file, prepares it and hands back the patch. Shared by the card and Properties. */
function useImagePicker(widget: WidgetModel, onChange?: (patch: WidgetPatch) => void) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const pick = async (file: File | undefined) => {
    if (!file || !onChange || widget.content.type !== "image") return;
    setBusy(true);
    setStatus(m.reading);
    const result = await readImageFile(file);
    setBusy(false);
    if (!result.ok) {
      setStatus(m[result.reason]);
      return;
    }
    onChange({ content: { ...widget.content, src: result.src }, proposed: false });
    setStatus(m.added(file.name));
  };
  const field = (
    <input
      ref={input}
      type="file"
      accept={IMAGE_TYPES.join(",")}
      className="sr-only"
      tabIndex={-1}
      aria-hidden
      onChange={(event) => {
        void pick(event.target.files?.[0]);
        // The same file can be chosen again.
        event.target.value = "";
      }}
    />
  );
  return { open: () => input.current?.click(), busy, status, field };
}

export function ImageWidgetBody({
  widget,
  onChange,
}: {
  widget: WidgetModel;
  onChange?: (patch: WidgetPatch) => void;
}) {
  const picker = useImagePicker(widget, onChange);
  if (widget.content.type !== "image") return null;
  const { src, alt, fit } = widget.content;
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- a data URL made in the browser
      <img
        src={src}
        alt={alt}
        draggable={false}
        className={cn("block size-full rounded-md", fit === "cover" ? "object-cover" : "object-contain")}
      />
    );
  }
  return (
    <div className="flex size-full flex-col items-center justify-center gap-2 rounded-md border border-dashed border-line-strong/50 p-3 text-center">
      <ImagePlus aria-hidden className="size-7 text-ink-muted" />
      <p className="text-sm font-semibold text-ink">{m.empty}</p>
      {onChange ? (
        <>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="nodrag"
            disabled={picker.busy}
            onClick={(event) => {
              event.stopPropagation();
              picker.open();
            }}
          >
            {picker.busy ? <LoaderCircle aria-hidden className="motion-safe:animate-spin" /> : <ImagePlus aria-hidden />}
            {picker.busy ? m.reading : m.choose}
          </Button>
          <p className="text-xs text-ink-muted">{m.formats}</p>
          {picker.field}
        </>
      ) : null}
      <p role="status" aria-live="polite" className="text-xs text-ink">
        {picker.busy ? "" : picker.status}
      </p>
    </div>
  );
}

export function ImageWidgetEditor({
  widget,
  onChange,
}: {
  widget: WidgetModel;
  onChange: (patch: WidgetPatch) => void;
}) {
  const id = useId();
  const picker = useImagePicker(widget, onChange);
  if (widget.content.type !== "image") return null;
  const content = widget.content;
  return (
    <div className="grid gap-4">
      <div className="grid gap-2">
        <span className="text-sm font-medium">{m.fieldImage}</span>
        {content.src ? (
          // eslint-disable-next-line @next/next/no-img-element -- a data URL made in the browser
          <img src={content.src} alt="" className="max-h-32 w-full rounded-md border border-border object-contain" />
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" disabled={picker.busy} onClick={picker.open}>
            {picker.busy ? <LoaderCircle aria-hidden className="motion-safe:animate-spin" /> : <ImagePlus aria-hidden />}
            {picker.busy ? m.reading : content.src ? m.replace : m.choose}
          </Button>
          {content.src ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onChange({ content: { ...content, src: "" } })}
            >
              <Trash2 aria-hidden />
              {m.remove}
            </Button>
          ) : null}
        </div>
        <p className="text-xs text-ink-muted">{m.formats}</p>
        <p role="status" aria-live="polite" className="text-xs text-ink">
          {picker.busy ? "" : picker.status}
        </p>
        {picker.field}
      </div>
      <div className="grid gap-2">
        <Label htmlFor={`${id}-alt`}>{m.fieldAlt}</Label>
        <Input
          id={`${id}-alt`}
          value={content.alt}
          aria-describedby={`${id}-alt-hint`}
          onChange={(event) => onChange({ content: { ...content, alt: event.target.value } })}
        />
        <p id={`${id}-alt-hint`} className="text-xs text-ink-muted">
          {content.src && !content.alt.trim() ? m.altMissing : m.altHint}
        </p>
      </div>
      <div className="grid gap-2">
        <Label htmlFor={`${id}-fit`}>{m.fieldFit}</Label>
        <select
          id={`${id}-fit`}
          value={content.fit}
          onChange={(event) => onChange({ content: { ...content, fit: event.target.value as ImageFit } })}
          className="h-9 rounded-button border border-input bg-background px-3 text-sm"
        >
          {(Object.keys(m.fits) as ImageFit[]).map((fit) => (
            <option key={fit} value={fit}>
              {m.fits[fit]}
            </option>
          ))}
        </select>
        <p className="text-xs text-ink-muted">{m.creditHint}</p>
      </div>
    </div>
  );
}
