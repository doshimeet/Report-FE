import { fitsContent, type WidgetModel } from "@/development-dataworkbench/domain/widget";
import { sectionOf } from "@/development-dataworkbench/domain/report-sections";
import { messages } from "@/development-dataworkbench/platform/messages";

const TEXTS = new Set(["text", "richtext", "narrative"]);
const PICTURES = new Set(["image", "live-image"]);

/** The line under a single element: what its data is and its source (R-10), as it has no title to say so.
 *  A text says only its source, and a picture needs neither. */
export function elementCaption(widget: WidgetModel): string {
  const { type: kind } = widget.content;
  const named = !TEXTS.has(kind) && !PICTURES.has(kind);
  return [named ? widget.title.trim().replace(/\.$/, "") : "", widget.citation.trim(), widget.isSample ? messages.widget.sampleData : ""]
    .filter(Boolean)
    .join(". ");
}

/** True when the title of a single element shows on the page: under its data, or over a section of the report. */
export const showsTitle = (widget: WidgetModel) =>
  sectionOf(widget) !== null || elementCaption({ ...widget, citation: "", isSample: false }) !== "";

/** A text typed on the page, with one set of formatting for all of it. */
export const isPlainText = (widget: WidgetModel) => fitsContent(widget) && TEXTS.has(widget.content.type);
