import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Italic,
  List,
  ListOrdered,
  Minus,
  Plus,
  type LucideIcon,
} from "lucide-react";
import { useId, type ReactNode } from "react";
import { cn } from "cn";

import {
  FONT_FAMILIES,
  TEXT_ALIGNS,
  TEXT_COLORS,
  type TextAlign,
} from "@/development-dataworkbench/domain/rich-text";
import {
  stepSectionSize,
  type ResolvedSectionStyle,
  type SectionStyle,
} from "@/development-dataworkbench/domain/widget-sections";
import type { ListKind } from "@/development-dataworkbench/domain/list-lines";
import { messages } from "@/development-dataworkbench/platform/messages";
import { SECTION_SWATCH_CLASS } from "@/development-dataworkbench/features/widget-shell/section-style";

const t = messages.sections;

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

const ALIGN_ICON: Record<TextAlign, LucideIcon> = {
  start: AlignLeft,
  center: AlignCenter,
  end: AlignRight,
  justify: AlignJustify,
};

function Divider() {
  return <span aria-hidden className="mx-0.5 h-5 w-px shrink-0 bg-line" />;
}

function Tool({
  label,
  pressed,
  onClick,
  children,
  role,
}: {
  label: string;
  pressed?: boolean;
  onClick: () => void;
  children: ReactNode;
  role?: "radio";
}) {
  return (
    <button
      type="button"
      role={role}
      aria-label={label}
      title={label}
      aria-pressed={role ? undefined : pressed}
      aria-checked={role ? pressed : undefined}
      // Keeps the caret in a field being typed into: formatting never takes focus from the text.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={cn(
        "grid size-8 shrink-0 place-items-center rounded-button text-ink-muted transition-colors hover:bg-accent hover:text-ink",
        pressed && "bg-chosen text-white hover:bg-chosen hover:text-white",
        FOCUS,
      )}
    >
      {children}
    </button>
  );
}

/** What the bar formats: the text part picked on the selected widget. */
export interface FormatTarget {
  /** The part's name, shown first in the bar: "Title", "Text", "Section 2". */
  label: string;
  style: ResolvedSectionStyle;
  apply: (patch: SectionStyle) => void;
  /** Bullets and numbering, for a text that takes them: the kind it is now, and the switch. */
  list?: { type: ListKind | null; toggle: (kind: ListKind) => void };
}

// Presentational (R-27). The Canva-style text bar (owner request 2026-12-11): it floats at the top
// centre of the canvas only while a text part of the selected widget is picked (its title or source, a
// text on its own or inside a widget, or a Rich text section), and holds that part's font, size, weight,
// slant, lists, alignment and colour. Nothing else: a chart's or a table's data is in
// the right sidebar. The part's name leads the bar as plain text (not a picker), so it is clear what
// is being formatted. Pressed states use aria-pressed or aria-checked, never colour alone (R-20).
// PROPOSED look (R-35).
export function SectionFormatBar({
  widgetTitle,
  target,
}: {
  widgetTitle: string;
  target: FormatTarget;
}) {
  return (
    <div
      role="toolbar"
      data-format-bar
      // Beside the open properties it takes a second line, so no control is out of sight.
      aria-label={t.barLabel(`${target.label}, ${widgetTitle}`)}
      className="nodrag absolute top-3 left-1/2 z-30 flex w-max max-w-[calc(100%-1.5rem)] -translate-x-1/2 flex-wrap items-center gap-1 rounded-md border border-line bg-card/95 px-2 py-1.5 shadow-lg backdrop-blur"
    >
      <span className="shrink-0 rounded-full bg-tint px-3 py-1 text-sm font-semibold text-ink-heading">
        {target.label}
      </span>

      <Divider />
      <FormatTools target={target} />
    </div>
  );
}

/** Font, size, weight, slant, lists, alignment and colour. */
function FormatTools({ target }: { target: FormatTarget }) {
  const fontId = useId();
  const { style, apply } = target;
  return (
    <>
      <label htmlFor={fontId} className="sr-only">
        {t.font}
      </label>
      <select
        id={fontId}
        value={style.family}
        onChange={(event) => {
          const picked = FONT_FAMILIES.find((f) => f === event.target.value);
          if (picked) apply({ family: picked });
        }}
        className={cn(
          "h-8 rounded-button border border-input bg-card px-3 text-sm text-ink hover:bg-accent",
          FOCUS,
        )}
      >
        {FONT_FAMILIES.map((family) => (
          <option key={family} value={family}>
            {t.families[family]}
          </option>
        ))}
      </select>

      <Divider />
      <div
        role="group"
        aria-label={t.size}
        className="flex items-center rounded-sm border border-input"
      >
        <Tool
          label={t.smaller}
          onClick={() => apply({ size: stepSectionSize(style.size, -1) })}
        >
          <Minus aria-hidden className="size-3.5" />
        </Tool>
        <output
          aria-live="polite"
          className="w-8 text-center text-sm font-semibold text-ink tabular-nums"
        >
          {style.size}
        </output>
        <Tool
          label={t.larger}
          onClick={() => apply({ size: stepSectionSize(style.size, 1) })}
        >
          <Plus aria-hidden className="size-3.5" />
        </Tool>
      </div>

      <Divider />
      <Tool label={t.bold} pressed={style.bold} onClick={() => apply({ bold: !style.bold })}>
        <Bold aria-hidden className="size-4" />
      </Tool>
      <Tool
        label={t.italic}
        pressed={style.italic}
        onClick={() => apply({ italic: !style.italic })}
      >
        <Italic aria-hidden className="size-4" />
      </Tool>

      {target.list ? (
        <>
          <Divider />
          <Tool label={t.bullets} pressed={target.list.type === "bullet"} onClick={() => target.list?.toggle("bullet")}>
            <List aria-hidden className="size-4" />
          </Tool>
          <Tool label={t.numbering} pressed={target.list.type === "number"} onClick={() => target.list?.toggle("number")}>
            <ListOrdered aria-hidden className="size-4" />
          </Tool>
        </>
      ) : null}

      <Divider />
      <div role="radiogroup" aria-label={t.align} className="flex items-center">
        {TEXT_ALIGNS.map((align) => {
          const Icon = ALIGN_ICON[align];
          return (
            <Tool
              key={align}
              role="radio"
              label={t.aligns[align]}
              pressed={style.align === align}
              onClick={() => apply({ align })}
            >
              <Icon aria-hidden className="size-4" />
            </Tool>
          );
        })}
      </div>

      <Divider />
      <div role="radiogroup" aria-label={t.color} className="flex items-center gap-1.5 px-1">
        {TEXT_COLORS.map((color) => {
          const on = style.color === color;
          return (
            <button
              key={color}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={t.colors[color]}
              title={t.colors[color]}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => apply({ color })}
              className={cn(
                "grid size-6 shrink-0 place-items-center rounded-button border border-line",
                on && "ring-2 ring-navy ring-offset-2 ring-offset-card",
                FOCUS,
              )}
            >
              <span
                aria-hidden
                className={cn("size-4 rounded-full", SECTION_SWATCH_CLASS[color])}
              />
            </button>
          );
        })}
      </div>
    </>
  );
}
