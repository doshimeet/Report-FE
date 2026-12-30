// Pure TypeScript: no React in the domain layer (R-28).
//
// The look of one element that shows data: the titles of its axes, its legend, the names and the colours of its
// series and so on (owner request 2026-12-28, every part of a widget can be changed). It is kept with the element's
// content in the API, holds only what differs from the usual, and never a number: those come from data.

export interface SeriesLook {
  /** The name of the series in the data. */
  of: string;
  /** Shown in place of it. */
  name?: string;
  /** One of the chart colours, 1 to 7. */
  color?: number;
}

export interface ElementLook {
  /** A title of its own above the element. */
  heading?: string;
  // Chart
  x_title?: string;
  y_title?: string;
  x_labels?: boolean;
  y_labels?: boolean;
  grid?: boolean;
  legend?: boolean;
  /** Chart: the values are written on it. Map: the list of values under it. */
  values?: boolean;
  series?: SeriesLook[];
  // Table
  label_title?: string;
  value_title?: string;
  stripes?: boolean;
  // Key figure
  caption?: string;
  unit?: boolean;
  size?: "small" | "large";
  color?: "muted" | "primary" | "navy";
}

export type LookedType = "chart" | "table" | "kpi" | "map";
export type LookText = "heading" | "x_title" | "y_title" | "label_title" | "value_title" | "caption";
export type LookSwitch = "x_labels" | "y_labels" | "grid" | "legend" | "values" | "stripes" | "unit";

export const CHART_COLORS = [1, 2, 3, 4, 5, 6, 7] as const;
export const FIGURE_SIZES = ["small", "large"] as const;
export const FIGURE_COLORS = ["muted", "primary", "navy"] as const;
/** The longest text the API takes. */
export const MOST_LETTERS = 200;

const FIELDS: Record<LookedType, { texts: readonly LookText[]; switches: readonly LookSwitch[] }> = {
  chart: { texts: ["heading", "x_title", "y_title"], switches: ["x_labels", "y_labels", "grid", "legend", "values"] },
  table: { texts: ["heading", "label_title", "value_title"], switches: ["stripes"] },
  kpi: { texts: ["heading", "caption"], switches: ["unit"] },
  map: { texts: ["heading"], switches: ["values"] },
};

export const isLooked = (type: string): type is LookedType => type in FIELDS;

/** Whether a switch is on when nothing was chosen. */
export const usualSwitch = (type: LookedType, field: LookSwitch) => (type === "chart" && field === "values") || field === "stripes" ? false : true;

/** A look as the API keeps it: trimmed, without what is empty or as usual, always in the same order. Undefined when nothing is left. */
export function keptLook(type: LookedType, look: ElementLook | null | undefined): ElementLook | undefined {
  if (!look) return undefined;
  const out: ElementLook = {};
  for (const field of FIELDS[type].texts) {
    const text = look[field]?.trim();
    if (text) out[field] = text;
  }
  for (const field of FIELDS[type].switches) {
    const on = look[field];
    if (on !== undefined && on !== null && on !== usualSwitch(type, field)) out[field] = on;
  }
  if (type === "kpi") {
    if (look.size) out.size = look.size;
    if (look.color) out.color = look.color;
  }
  if (type === "chart") {
    const series = (look.series ?? []).flatMap(({ of, name, color }) => {
      const shown = name?.trim();
      return shown || color ? [{ of, ...(shown ? { name: shown } : {}), ...(color ? { color } : {}) }] : [];
    });
    if (series.length > 0) out.series = series;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/** The look with one series changed. */
export function withSeries(look: ElementLook, of: string, patch: Omit<SeriesLook, "of">): ElementLook {
  const now = look.series ?? [];
  const held = now.some((one) => one.of === of);
  return { ...look, series: held ? now.map((one) => (one.of === of ? { ...one, ...patch } : one)) : [...now, { of, ...patch }] };
}

/** What a series of a chart is called on it. */
export const seriesName = (look: ElementLook | null | undefined, of: string) => look?.series?.find((one) => one.of === of)?.name?.trim() || of;

/** A look typed as JSON (Dev mode), or the field that is wrong. */
export function readLook(type: LookedType, value: unknown, series: readonly string[]): { look: ElementLook | undefined } | { wrong: string } {
  if (value === null) return { look: undefined };
  if (typeof value !== "object" || Array.isArray(value)) return { wrong: "" };
  const { texts, switches } = FIELDS[type];
  const isText = (one: unknown) => typeof one === "string" && one.length <= MOST_LETTERS;
  for (const [field, one] of Object.entries(value)) {
    const right =
      (texts as readonly string[]).includes(field)
        ? isText(one)
        : (switches as readonly string[]).includes(field)
          ? typeof one === "boolean"
          : type === "kpi" && field === "size"
            ? (FIGURE_SIZES as readonly unknown[]).includes(one)
            : type === "kpi" && field === "color"
              ? (FIGURE_COLORS as readonly unknown[]).includes(one)
              : type === "chart" &&
                field === "series" &&
                Array.isArray(one) &&
                one.every(
                  (item: unknown) =>
                    typeof item === "object" &&
                    item !== null &&
                    "of" in item &&
                    series.includes(item.of as string) &&
                    Object.entries(item).every(
                      ([key, held]) => key === "of" || (key === "name" ? isText(held) : key === "color" && (CHART_COLORS as readonly unknown[]).includes(held))
                    )
                );
    if (!right) return { wrong: field };
  }
  return { look: keptLook(type, value as ElementLook) };
}
