import { useState } from "react";
import { Plus, Search } from "lucide-react";
import { cn } from "cn";

import {
  TEMPLATE_CATEGORIES,
  templateWidgetCount,
  type PageTemplate,
  type PageTemplateId,
  type TemplateCategory,
} from "@/development-dataworkbench/domain/page-template";
import { messages } from "@/development-dataworkbench/platform/messages";

import { GalleryTileBody, tileClass, toneAt } from "./GalleryTile";
import { TemplateDiagram } from "./PageTemplatePanel";

const m = messages.pageTemplate;
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

// Presentational (R-27). The page templates as a Canva-like gallery (owner request 2026-12-10): a
// search field, filter chips by what a template is made of, a Blank page tile and one pastel tile
// per template. Used in the left sidebar (one column) and on the blank canvas (`columns`).
export function TemplateGallery({
  templates,
  onApply,
  onBlankPage,
  announcement,
  pageSelected = false,
  columns = 1,
  showBlank = true,
}: {
  templates: readonly PageTemplate[];
  onApply: (id: PageTemplateId) => void;
  onBlankPage?: () => void;
  /** Text for the polite live region. One new text per action (R-19). */
  announcement?: string;
  /** A page is selected, so a template goes onto it when it is empty. */
  pageSelected?: boolean;
  columns?: 1 | 2 | 3;
  showBlank?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<TemplateCategory | "all">("all");
  const needle = query.trim().toLowerCase();
  const shown = templates.filter(
    (template) =>
      (category === "all" || template.category === category) &&
      (needle === "" || m.names[template.id].toLowerCase().includes(needle))
  );
  const grid = { 1: "grid-cols-1", 2: "sm:grid-cols-2", 3: "sm:grid-cols-2 lg:grid-cols-3" }[columns];

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <label className="relative block">
        <span className="sr-only">{m.searchLabel}</span>
        <Search aria-hidden className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={m.search}
          className={cn(
            "h-11 w-full rounded-button border border-line-strong/50 bg-card ps-10 pe-4 text-sm text-ink placeholder:text-ink-muted",
            FOCUS
          )}
        />
      </label>

      <div role="group" aria-label={m.filterLabel} className="flex flex-wrap gap-1.5">
        {(["all", ...TEMPLATE_CATEGORIES] as const).map((id) => {
          const on = category === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={on}
              onClick={() => setCategory(id)}
              className={cn(
                "inline-flex h-8 items-center rounded-button border px-3 text-xs",
                on ? "border-chosen bg-chosen font-bold text-white" : "border-line bg-card font-medium text-ink hover:bg-tint-hover",
                FOCUS
              )}
            >
              {id === "all" ? m.all : m.categories[id]}
            </button>
          );
        })}
      </div>

      {pageSelected ? <p className="text-xs font-semibold text-primary">{m.onPageHint}</p> : null}

      <ul className={cn("grid gap-3", grid)}>
        {showBlank && onBlankPage && category === "all" && needle === "" ? (
          <li className="min-w-0">
            <button type="button" onClick={onBlankPage} className={tileClass("plain")}>
              <GalleryTileBody
                name={m.blankPage}
                meta={m.blankPageHint}
                thumbnail={
                  <span className="grid aspect-[8/7] place-items-center rounded-md border border-dashed border-line-strong/60 bg-card text-ink-muted">
                    <Plus className="size-5" />
                  </span>
                }
              />
            </button>
          </li>
        ) : null}
        {shown.map((template, index) => (
          <li key={template.id} className="min-w-0">
            <button type="button" onClick={() => onApply(template.id)} className={tileClass(toneAt(index))}>
              <GalleryTileBody
                name={m.names[template.id]}
                meta={messages.layout.widgets(templateWidgetCount(template))}
                thumbnail={<TemplateDiagram template={template} />}
              />
            </button>
          </li>
        ))}
      </ul>
      {shown.length === 0 ? <p className="text-sm text-ink-muted">{m.noMatch}</p> : null}

      {announcement !== undefined ? (
        <div role="status" aria-live="polite" className="sr-only">
          {announcement}
        </div>
      ) : null}
    </div>
  );
}
