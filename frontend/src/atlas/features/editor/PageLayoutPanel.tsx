import { useId } from "react";
import { Check, SquareDashed } from "lucide-react";

import {
  isPageLayoutId,
  slotCount,
  type PageLayoutId,
  type PageLayoutPreset,
} from "@/atlas/domain/page-layout";
import type { WidgetSize } from "@/atlas/domain/widget";
import { messages } from "@/atlas/platform/messages";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

import { BlurredPreview, PREVIEW_CYCLE } from "./BlurredPreview";
import { GalleryTileBody, tileClass, toneAt } from "./GalleryTile";
import { PaneSection } from "./PaneSection";

// Visible focus (R-21). shadcn's own ring is a 50% tint, so add a solid outline. `outline-none` in
// the shadcn base also clears the width, so the solid style is restated (Tailwind 4).
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

// The value of the "No layout" item: a ToggleGroup value cannot be null.
const NONE = "none";

// Thumbnail columns: a page row is six columns, so a third is 2, a half is 3 and a full is 6.
const SPAN: Record<WidgetSize, string> = {
  third: "col-span-2",
  half: "col-span-3",
  full: "col-span-6",
};

// A mini diagram, drawn in the "iPhone widget" style of the canvas (PROPOSED, R-35): a grey page
// with white, borderless, softly shadowed tiles. A mini diagram of one page's grid, built from CSS. Decorative: the option's name carries the
// meaning (R-20), so the whole diagram is aria-hidden. Tokens only (R-34).
export function LayoutDiagram({ preset }: { preset: PageLayoutPreset }) {
  return (
    <span
      aria-hidden="true"
      className="flex aspect-[8/7] w-full flex-col gap-1 rounded-lg bg-surface-2 p-1.5"
    >
      {preset.rows.map((row, rowIndex) => (
        <span key={rowIndex} className="grid min-h-0 flex-1 grid-cols-6 gap-1">
          {row.map((size, slotIndex) => (
            <span
              key={slotIndex}
              className={`${SPAN[size]} relative overflow-hidden rounded-[5px] bg-card shadow-[0_2px_5px_color-mix(in_srgb,var(--navy)_10%,transparent)]`}
            >
              <BlurredPreview variant={PREVIEW_CYCLE[(rowIndex * 3 + slotIndex) % PREVIEW_CYCLE.length]} />
            </span>
          ))}
        </span>
      ))}
    </span>
  );
}

// The active option shows by more than colour (R-20): a thicker border plus a check mark. The padding
// shrinks as the border grows, so the thumbnail does not shift.
const OPTION =
  // The "iPhone widget" card (PROPOSED, R-35): no visible border until selected, soft shadow.
  `relative h-auto min-w-0 w-full whitespace-normal rounded-2xl border border-transparent bg-card ` +
  `shadow-[var(--widget-shadow)] hover:bg-tint-hover p-2 text-start ` +
  `data-[state=on]:border-2 data-[state=on]:border-ring data-[state=on]:bg-accent data-[state=on]:p-1.75 ${FOCUS}`;

// In the sidebar gallery (owner request 2026-12-10) a layout is a Canva-like tile; the chosen one has
// a 3px navy ring and a check before its name (R-20). The toggle item's own look is reset.
const TILE_ITEM =
  "h-24 border-0 p-0 shadow-none hover:bg-transparent data-[state=on]:bg-transparent data-[state=on]:ring-[3px] data-[state=on]:ring-navy";

function TileCheck() {
  return (
    <span aria-hidden className="grid size-4 shrink-0 place-items-center rounded-full bg-navy text-white">
      <Check className="size-3" />
    </span>
  );
}

function CheckMark() {
  return (
    <span
      aria-hidden="true"
      className="absolute end-1 top-1 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground"
    >
      <Check className="size-3" />
    </span>
  );
}

// Presentational (R-27). The "Page layouts" section of the left pane: a labelled single-choice group
// of thumbnail buttons. The group is a radio group, so Tab enters it once and the arrow keys move
// between options. Choosing the active option again does nothing (an empty value must not deselect).
export function PageLayoutPanel({
  layouts,
  activeId,
  announcement,
  onChange,
  open,
  onToggle,
  scopeNote = null,
  bare = false,
}: {
  layouts: readonly PageLayoutPreset[];
  /** Null means "No layout". */
  activeId: PageLayoutId | null;
  /** Text for the polite live region. One new text per choice (R-19). */
  announcement: string;
  onChange: (id: PageLayoutId | null) => void;
  open: boolean;
  onToggle: () => void;
  /** Shown when a page is selected: the layout then applies to that page only. */
  scopeNote?: string | null;
  /** Shown in the left sidebar, which names it: no heading or folding. */
  bare?: boolean;
}) {
  const baseId = useId();
  const helpId = `${baseId}-help`;

  const activeName =
    activeId === null ? messages.pageLayout.none : messages.pageLayout.presets[activeId];

  return (
    <PaneSection
      title={messages.pageLayout.title}
      // The current state stays visible while folded (and is part of the button's name).
      summary={activeName}
      open={open}
      onToggle={onToggle}
      announcement={announcement}
      bare={bare}
    >
      <p id={helpId} className="text-xs text-muted-foreground">
        {messages.pageLayout.description}
      </p>
      {scopeNote ? (
        <p className="text-xs font-semibold text-primary">{scopeNote}</p>
      ) : bare ? (
        <p className="rounded-xl bg-tint px-3 py-2 text-xs text-ink-heading">{messages.pageLayout.selectPageHint}</p>
      ) : null}

      <ToggleGroup
        type="single"
        variant="outline"
        value={activeId ?? NONE}
        aria-label={messages.pageLayout.groupLabel}
        aria-describedby={helpId}
        // `grid-cols-1`-style discipline: a grid with minmax(0, 1fr) columns never grows to its
        // widest child, so the pane does not overflow sideways.
        className={
          bare
            ? "grid w-full grid-cols-1 items-stretch gap-3"
            : "grid w-full grid-cols-[repeat(2,minmax(0,1fr))] items-stretch gap-2"
        }
        // An empty value (choosing the active item again) must not deselect: ignore it.
        onValueChange={(value) => {
          // For a selected page, pressing the active layout again applies it again (the widgets may
          // have changed since). Otherwise an empty value must not deselect.
          if (value === "") {
            if (scopeNote && activeId) onChange(activeId);
            return;
          }
          if (value === NONE) onChange(null);
          else if (isPageLayoutId(value)) onChange(value);
        }}
      >
        {bare ? null : (
        <ToggleGroupItem
          value={NONE}
          className={`${OPTION} col-span-2 justify-start gap-2`}
        >
          <SquareDashed aria-hidden="true" className="size-5 text-muted-foreground" />
          <span className="text-xs font-medium">{messages.pageLayout.none}</span>
          {activeId === null ? <CheckMark /> : null}
        </ToggleGroupItem>
        )}

        {layouts.map((preset) => {
          const name = messages.pageLayout.presets[preset.id];
          const slots = messages.pageLayout.slots(slotCount(preset));
          if (bare)
            return (
              <ToggleGroupItem
                key={preset.id}
                value={preset.id}
                className={tileClass(toneAt(layouts.indexOf(preset) + 2), TILE_ITEM)}
              >
                <GalleryTileBody
                  name={name}
                  meta={slots}
                  thumbnail={<LayoutDiagram preset={preset} />}
                  badge={activeId === preset.id ? <TileCheck /> : undefined}
                />
              </ToggleGroupItem>
            );
          return (
            <ToggleGroupItem
              key={preset.id}
              value={preset.id}
              className={`${OPTION} flex-col items-stretch gap-1.5`}
            >
              <LayoutDiagram preset={preset} />
              {/* The accessible name comes from the visible text (WCAG 2.5.3, Label in Name); the
                  sr-only comma keeps it reading "Three across, 3 slots". */}
              <span className="block text-xs leading-tight font-medium">{name}</span>
              <span className="sr-only">, </span>
              <span className="block text-xs leading-tight text-muted-foreground">{slots}</span>
              {activeId === preset.id ? <CheckMark /> : null}
            </ToggleGroupItem>
          );
        })}
      </ToggleGroup>
      {bare && activeId !== null ? (
        <button
          type="button"
          onClick={() => onChange(null)}
          className={`inline-flex items-center gap-2 self-start rounded-full px-3 py-1.5 text-sm font-semibold text-primary hover:bg-tint-hover ${FOCUS}`}
        >
          <SquareDashed aria-hidden className="size-4" />
          {messages.pageLayout.none}
        </button>
      ) : null}
    </PaneSection>
  );
}
