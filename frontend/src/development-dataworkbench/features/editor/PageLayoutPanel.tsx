import { useId } from "react";
import { SquareDashed } from "lucide-react";

import {
  isPageLayoutId,
  slotCount,
  type PageLayoutId,
  type PageLayoutPreset,
} from "@/development-dataworkbench/domain/page-layout";
import { messages } from "@/development-dataworkbench/platform/messages";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

import { GalleryTileBody, tileClass, toneAt } from "./GalleryTile";
import { PageThumbnail, THUMBNAIL_CYCLE } from "./PageThumbnail";
import { PaneSection } from "./PaneSection";

// Visible focus (R-21). shadcn's own ring is a 50% tint, so add a solid outline. `outline-none` in
// the shadcn base also clears the width, so the solid style is restated (Tailwind 4).
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

// The value of the "No layout" item: a ToggleGroup value cannot be null.
const NONE = "none";

/** A layout as a small page, with a widget of a different kind in each place. */
export function LayoutDiagram({ preset }: { preset: PageLayoutPreset }) {
  const before = (row: number) => preset.rows.slice(0, row).flat().length;
  return (
    <PageThumbnail
      rows={preset.rows.map((row, r) =>
        row.map((size, i) => ({ size, type: THUMBNAIL_CYCLE[(before(r) + i) % THUMBNAIL_CYCLE.length] }))
      )}
    />
  );
}

// The active option is filled navy with white text, with no tick (owner request 2026-12-12).
const OPTION =
  // The "iPhone widget" card (PROPOSED, R-35): no visible border until selected, soft shadow.
  `relative h-auto min-w-0 w-full whitespace-normal rounded-sm border border-transparent bg-card ` +
  `shadow-[var(--widget-shadow)] hover:bg-tint-hover p-2 text-start ` +
  `data-[state=on]:bg-chosen data-[state=on]:text-white ${FOCUS}`;

// In the sidebar gallery (owner request 2026-12-10) a layout is a Canva-like tile; the chosen one has
// filled navy with white text. The toggle item's own look is reset.
const TILE_ITEM =
  "h-24 border-0 p-0 shadow-none hover:bg-transparent data-[state=on]:bg-chosen data-[state=on]:bg-none";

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
          <SquareDashed aria-hidden="true" className="size-5" />
          <span className="text-xs font-medium">{messages.pageLayout.none}</span>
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
                  chosen={activeId === preset.id}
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
                  sr-only comma keeps it reading "Three-way comparison, 3 slots". */}
              <span className="block text-xs leading-tight font-medium">{name}</span>
              <span className="sr-only">, </span>
              <span className={`block text-xs leading-tight ${activeId === preset.id ? "text-white/90" : "text-muted-foreground"}`}>{slots}</span>
            </ToggleGroupItem>
          );
        })}
      </ToggleGroup>
      {bare && activeId !== null ? (
        <button
          type="button"
          onClick={() => onChange(null)}
          className={`inline-flex items-center gap-2 self-start rounded-button px-3 py-1.5 text-sm font-semibold text-primary hover:bg-tint-hover ${FOCUS}`}
        >
          <SquareDashed aria-hidden className="size-4" />
          {messages.pageLayout.none}
        </button>
      ) : null}
    </PaneSection>
  );
}
