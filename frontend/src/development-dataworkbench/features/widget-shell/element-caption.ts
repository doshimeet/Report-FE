import { fitsContent, type WidgetModel } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";

const TEXTS = new Set(["text", "richtext", "narrative"]);
const PICTURES = new Set(["image", "live-image"]);

/** The line under a single element: what its data is and its source (R-10), as it has no title to say so.
 *  A text says only its source, and a picture needs neither. */
export function elementCaption(widget: WidgetModel): string {
  const { kind } = widget.content;
  const named = !TEXTS.has(kind) && !PICTURES.has(kind);
  return [named ? widget.title.trim().replace(/\.$/, "") : "", widget.citation.trim(), widget.isSample ? messages.widget.sampleData : ""]
    .filter(Boolean)
    .join(". ");
}

/** A text typed on the page, with one set of formatting for all of it. */
export const isPlainText = (widget: WidgetModel) => fitsContent(widget) && TEXTS.has(widget.content.kind);
