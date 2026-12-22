import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "cn";

import { resolvedSectionStyle, visibleSections, type SectionId } from "@/development-dataworkbench/domain/widget-sections";
import type { CardTone, WidgetHue, WidgetModel } from "@/development-dataworkbench/domain/widget";
import { sectionTextClass, sectionTextStyle } from "@/development-dataworkbench/features/widget-shell/section-style";
import { messages } from "@/development-dataworkbench/platform/messages";

export type TextSection = Exclude<SectionId, "content">;

/**
 * The card of a widget of several elements: its title, content and source, in the widget's own order. Read
 * only by itself. The workbench's WidgetShell passes `text`, `frame`, `controls` and `footer` to edit it.
 */
export function WidgetCard({
  widget,
  tone = "plain",
  hue,
  icon: Icon,
  selected = false,
  editing = false,
  busy = false,
  text,
  frame = (id, child, className) =>
    child === null ? null : (
      <div key={id} data-section={id} className={cn("rounded-md", className)}>
        {child}
      </div>
    ),
  controls,
  footer,
  children,
}: {
  widget: WidgetModel;
  tone?: CardTone;
  hue?: WidgetHue;
  /** Shown in a chip before the title. */
  icon?: LucideIcon;
  selected?: boolean;
  editing?: boolean;
  busy?: boolean;
  /** Draws the title or the source. `outside` is the source under the card. */
  text?: (id: TextSection, outside: boolean) => ReactNode;
  /** Goes round each section. */
  frame?: (id: SectionId, child: ReactNode, className?: string) => ReactNode;
  /** At the end of the header. */
  controls?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const title = widget.title || messages.widget.untitled;
  const dim = widget.hidden ? "grayscale" : undefined;
  // The leading title stays in the header beside the type chip; the source keeps its place under the card
  // while it is last; everything else flows inside the card.
  const order = visibleSections(widget.sections);
  const lead = order[0] === "title" ? (["title"] as const) : [];
  const rest = order.slice(lead.length);
  const sourceOutside = rest[rest.length - 1] === "source";
  const flow = sourceOutside ? rest.slice(0, -1) : rest;

  function plainText(id: TextSection, outside: boolean) {
    const words = id === "title" ? title : widget.citation;
    if (!words) return null;
    const style = resolvedSectionStyle(widget.sections, id);
    const Tag = id === "title" ? "h2" : "p";
    return (
      <Tag
        className={cn(
          id === "title" ? "leading-tight tracking-[-0.005em]" : "leading-snug",
          outside && "truncate px-2",
          sectionTextClass(style)
        )}
        style={sectionTextStyle(id, style)}
      >
        {words}
      </Tag>
    );
  }
  const draw = text ?? plainText;

  const content = (
    // nodrag and nowheel: charts and scrolling text never start a canvas drag or zoom (R-17).
    // The scroll region is keyboard reachable and labelled (R-21).
    <div
      role="region"
      data-widget-content
      aria-label={messages.widget.contentLabel}
      aria-busy={busy}
      tabIndex={0}
      className={cn(
        // One base size for the body of every widget (owner request 2026-12-14): 14px text, with
        // labels, axes and legends a step smaller at 12px and figures larger, the same in every type.
        "nodrag nowheel min-h-0 flex-1 overflow-auto text-sm",
        tone === "inset" && "widget-inset",
        dim
      )}
    >
      {children}
    </div>
  );

  return (
    // The source sits under the card, centred, as in the bento reference (owner request 2026-12-09);
    // the card fills the rest of its box.
    <div className="[container-type:size] flex h-full w-full flex-col gap-1.5" data-editing-widget={editing ? widget.id : undefined}>
      <article
        aria-label={title}
        data-tone={tone}
        data-hue={hue}
        data-selected={selected}
        data-hidden={widget.hidden}
        data-editing={editing}
        className={cn(
          // Surface, border, radius and shadow come from `.widget-card` in globals.css (the
          // "iPhone widget" style, PROPOSED R-35), including the hidden look via data-hidden.
          "widget-card flex min-h-0 w-full flex-1 flex-col gap-1.5 px-2.5 py-2 text-card-foreground",
          // A new widget pops in (a short fade and zoom); skipped under reduced motion (R-20).
          "motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 motion-safe:duration-300",
          // Selection is a thick outline, not a colour change alone (R-20).
          // (The same ring shows while the React Flow node wrapper has keyboard focus: see the
          // `.react-flow__node:focus-visible` rule in globals.css, R-21.)
          selected && "outline-[3px] outline-solid outline-offset-2 outline-ring"
        )}
      >
        <header className="flex items-start justify-between gap-2">
          <div className={cn("flex min-w-0 flex-1 items-start gap-2", dim)}>
            {Icon ? (
              <span
                aria-hidden
                className="widget-hue-chip inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-ink-heading"
              >
                <Icon className="size-4" strokeWidth={2.25} />
              </span>
            ) : null}
            <div className="flex min-w-0 flex-1 flex-col gap-1 self-center">{lead.map((id) => frame(id, draw(id, false)))}</div>
          </div>
          {controls}
        </header>
        {flow.map((id) =>
          id === "content" ? frame(id, content, "flex min-h-0 flex-1 flex-col") : frame(id, draw(id, false), dim)
        )}
        {footer}
      </article>
      {sourceOutside ? frame("source", draw("source", true), dim) : null}
    </div>
  );
}
