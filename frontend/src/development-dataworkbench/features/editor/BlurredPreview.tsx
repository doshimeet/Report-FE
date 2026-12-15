import type { WidgetKind } from "@/development-dataworkbench/domain/widget";

export type PreviewVariant = "text" | "bars" | "pie" | "dots";

// The variants, in the order the layout thumbnails cycle through them (they have no widget kinds).
export const PREVIEW_CYCLE: readonly PreviewVariant[] = ["bars", "text", "pie", "dots"];

/** The preview that stands for a widget kind in a template thumbnail. */
export function previewForKind(kind: WidgetKind): PreviewVariant {
  if (kind === "text" || kind === "richtext") return "text";
  if (kind === "bar" || kind === "line" || kind === "area" || kind === "datatable") return "bars";
  if (kind === "pie") return "pie";
  return "dots";
}

// Static, softly blurred stand-ins for content (text lines, bars, a pie, scattered dots), drawn in
// the thumbnails of the page layouts and page templates so each block reads as a widget without
// showing any real text or numbers. Nothing moves. Decorative: the thumbnails are aria-hidden and
// the visible option name carries the meaning (R-20). Tokens only (R-34). The shapes differ, so the
// kind is not shown by colour alone.
export function BlurredPreview({ variant }: { variant: PreviewVariant }) {
  return (
    <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center p-1 blur-[1.5px]">
      {variant === "text" ? (
        <span className="flex w-full flex-col gap-[3px]">
          <span className="h-[3px] w-full rounded-full bg-foreground/30" />
          <span className="h-[3px] w-5/6 rounded-full bg-foreground/25" />
          <span className="h-[3px] w-full rounded-full bg-foreground/30" />
          <span className="h-[3px] w-2/3 rounded-full bg-foreground/25" />
        </span>
      ) : null}
      {variant === "bars" ? (
        <span className="flex h-full w-full items-end justify-center gap-[3px]">
          <span className="h-2/5 w-1.5 rounded-t-[1px] bg-chart-1/60" />
          <span className="h-4/5 w-1.5 rounded-t-[1px] bg-chart-1/60" />
          <span className="h-3/5 w-1.5 rounded-t-[1px] bg-chart-1/60" />
          <span className="h-full w-1.5 rounded-t-[1px] bg-chart-1/60" />
          <span className="h-1/2 w-1.5 rounded-t-[1px] bg-chart-1/60" />
        </span>
      ) : null}
      {variant === "pie" ? (
        <span className="aspect-square h-4/5 max-h-full rounded-full bg-[conic-gradient(var(--chart-1)_0_38%,var(--chart-2)_0_68%,var(--chart-3)_0)] opacity-70" />
      ) : null}
      {variant === "dots" ? (
        <span className="relative h-full w-full">
          <span className="absolute start-[12%] top-[62%] size-1.5 rounded-full bg-chart-2/70" />
          <span className="absolute start-[28%] top-[48%] size-1.5 rounded-full bg-chart-2/70" />
          <span className="absolute start-[44%] top-[56%] size-1.5 rounded-full bg-chart-2/70" />
          <span className="absolute start-[58%] top-[30%] size-1.5 rounded-full bg-chart-2/70" />
          <span className="absolute start-[74%] top-[22%] size-1.5 rounded-full bg-chart-2/70" />
          <span className="absolute start-[84%] top-[36%] size-1.5 rounded-full bg-chart-2/70" />
        </span>
      ) : null}
    </span>
  );
}
