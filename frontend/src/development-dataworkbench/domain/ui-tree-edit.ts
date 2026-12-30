// Pure TypeScript: no React in the domain layer (R-28).
//
// The way back from the report JSON to the report (Dev mode, owner request 2026-12-16). The edited JSON
// is compared with the JSON it started from (`base`), and only what differs is put on the widgets as they
// are now, so a change made on the canvas meanwhile is kept. All or nothing: with any issue, nothing is
// applied. What the canvas does not let a person change is refused here too. Above all the numbers of an
// API widget: each stands for a claim, so it is never typed (R-03).

import { asType } from "./as-type";
import { PAGE_ORIENTATIONS, LAYOUT_MODES, type LayoutMode, type PageOrientation } from "./layout";
import {
  BLOCK_TYPES,
  FONT_FAMILIES,
  FONT_SIZES,
  TEXT_ALIGNS,
  TEXT_COLORS,
  TYPE_DEFAULTS,
  createBlockId,
  type BlockType,
  type TextBlock,
} from "./rich-text";
import { isLooked, readLook } from "./element-look";
import { withScopeNode, type UiTree, type UiTreeScope } from "./ui-tree";
import { VISUAL_KINDS, isVisualKind } from "./visual";
import { anatomyAfterEdit } from "./widget-anatomy";
import { SECTION_IDS, canRemoveSection, isSectionId, type WidgetSections } from "./widget-sections";
import {
  MAX_WIDGET_HEIGHT,
  MAX_WIDGET_WIDTH,
  MIN_WIDGET_WIDTH,
  WIDGET_SIZES,
  WIDGET_WIDTH,
  exactSizePatch,
  minWidgetHeight,
  isCategoryKind,
  isWidgetKind,
  isWidgetSize,
  widgetHeight,
  widgetWidth,
  type CategoryDatum,
  type WidgetContent,
  type WidgetKind,
  type WidgetModel,
  type WidgetPatch,
} from "./widget";

/** Why an edit is refused. `detail` is what would be accepted, or the line of a syntax error. */
export interface TreeIssue {
  code:
    | "syntax"
    | "readOnly"
    | "unknownField"
    | "expected"
    | "number"
    | "position"
    | "unknownWidget"
    | "duplicateWidget";
  path: string;
  detail?: string;
}

export interface TreeChange {
  widgets: WidgetModel[];
  /** The widgets the edit took out, with their places, for Undo (R-10). */
  removed: { widget: WidgetModel; index: number }[];
  minPages: number;
  layoutMode: LayoutMode;
  orientation: PageOrientation;
}

export type TreeEditResult = { ok: true; change: TreeChange } | { ok: false; issues: TreeIssue[] };

/** Reads report JSON copied before each node had an `id` (schema 3), when a page had a `page_id` instead. */
function fromOlder(key: string, value: unknown): unknown {
  const node = asType(key, value);
  if (!isRecord(node) || !("entity_type" in node) || "id" in node) return node;
  const { root_id, page_id, section_id, ...rest } = node;
  const id = root_id ?? page_id ?? section_id;
  return id === undefined ? node : { id, ...rest };
}

type Json = Record<string, unknown>;
const isRecord = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Equal as JSON, whatever the order of the keys. */
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((item, i) => same(item, b[i]));
  if (!isRecord(a) || !isRecord(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => key in b && same(a[key], b[key]));
}

/** The line of a syntax error, when the browser says where it is. */
function errorLine(error: unknown, text: string): string | undefined {
  const message = error instanceof Error ? error.message : "";
  const line = message.match(/line (\d+)/)?.[1];
  if (line) return line;
  const position = message.match(/position (\d+)/)?.[1];
  return position ? String(text.slice(0, Number(position)).split("\n").length) : undefined;
}

/** Stops the reading of one value. The issue is collected, and the others are still looked for. */
class Refused extends Error {
  constructor(readonly issue: TreeIssue) {
    super(issue.code);
  }
}
const refuse = (code: TreeIssue["code"], path: string, detail?: string): never => {
  throw new Refused({ code, path, detail });
};

function record(value: unknown, path: string, keys?: readonly string[]): Json {
  if (!isRecord(value)) return refuse("expected", path, "{ … }");
  const unknown = keys && Object.keys(value).find((key) => !keys.includes(key));
  if (unknown !== undefined) refuse("unknownField", `${path}.${unknown}`);
  return value;
}
const list = (value: unknown, path: string): unknown[] =>
  Array.isArray(value) ? value : refuse("expected", path, "[ … ]");
const string = (value: unknown, path: string): string =>
  typeof value === "string" ? value : refuse("expected", path, '"…"');
const boolean = (value: unknown, path: string): boolean =>
  typeof value === "boolean" ? value : refuse("expected", path, "true, false");
const finite = (value: unknown, path: string): number =>
  typeof value === "number" && Number.isFinite(value) ? value : refuse("expected", path, "0, 1.5 …");
function within(value: unknown, path: string, min: number, max: number): number {
  const number = finite(value, path);
  return number >= min && number <= max ? number : refuse("expected", path, `${min}–${max}`);
}
function oneOf<T extends string | number>(value: unknown, path: string, options: readonly T[]): T {
  return options.find((option) => option === value) ?? refuse("expected", path, options.join(", "));
}

// ---- Content ----

function rows(value: unknown, path: string, before: unknown): CategoryDatum[] {
  const kept = Array.isArray(before) ? before : [];
  return list(value, path).map((item, i) => {
    // A row with a claim behind it stays exactly as it is.
    if (kept.some((row) => same(row, item))) return item as CategoryDatum;
    const at = `${path}[${i}]`;
    const row = record(item, at, ["label", "value", "unit", "mark"]);
    if ("mark" in row) refuse("number", at);
    return {
      label: string(row.label, `${at}.label`),
      value: finite(row.value, `${at}.value`),
      ...("unit" in row ? { unit: string(row.unit, `${at}.unit`) } : {}),
    };
  });
}

function richBlocks(value: unknown, path: string): TextBlock[] {
  const ids = new Set<string>();
  return list(value, path).map((item, i) => {
    const at = `${path}[${i}]`;
    const block = record(item, at, ["id", "type", "text", "style"]);
    const type: BlockType = oneOf(block.type, `${at}.type`, BLOCK_TYPES);
    const style = record(block.style ?? {}, `${at}.style`, [
      "size", "family", "bold", "italic", "underline", "align", "color",
    ]);
    const defaults = { family: "sans", underline: false, align: "start", ...TYPE_DEFAULTS[type] } as const;
    // A block pasted as a copy gets an id of its own.
    let id = "id" in block ? string(block.id, `${at}.id`) : createBlockId();
    if (id === "" || ids.has(id)) id = createBlockId();
    ids.add(id);
    return {
      id,
      type,
      text: string(block.text, `${at}.text`),
      style: {
        size: oneOf(style.size ?? defaults.size, `${at}.style.size`, FONT_SIZES),
        family: oneOf(style.family ?? defaults.family, `${at}.style.family`, FONT_FAMILIES),
        bold: boolean(style.bold ?? defaults.bold, `${at}.style.bold`),
        italic: boolean(style.italic ?? defaults.italic, `${at}.style.italic`),
        underline: boolean(style.underline ?? defaults.underline, `${at}.style.underline`),
        align: oneOf(style.align ?? defaults.align, `${at}.style.align`, TEXT_ALIGNS),
        color: oneOf(style.color ?? defaults.color, `${at}.style.color`, TEXT_COLORS),
      },
    };
  });
}

/** The content of a widget the browser made, read as one of `kind`. */
function ownContent(kind: WidgetKind, value: Json, before: Json, path: string): WidgetContent {
  switch (kind) {
    case "text":
      record(value, path, ["type", "body"]);
      return { type: kind, body: string(value.body, `${path}.body`) };
    case "richtext":
      record(value, path, ["type", "blocks"]);
      return { type: kind, blocks: richBlocks(value.blocks, `${path}.blocks`) };
    case "image": {
      record(value, path, ["type", "src", "alt", "fit"]);
      const src = string(value.src, `${path}.src`);
      // Only a picture held in the report: never an address that would be fetched.
      if (src !== "" && !src.startsWith("data:image/")) refuse("expected", `${path}.src`, '"data:image/…"');
      return { type: kind, src, alt: string(value.alt, `${path}.alt`), fit: oneOf(value.fit, `${path}.fit`, ["contain", "cover"]) };
    }
    case "scatter":
      record(value, path, ["type", "data"]);
      return {
        type: kind,
        data: list(value.data, `${path}.data`).map((item, i) => {
          if (Array.isArray(before.data) && before.data.some((row) => same(row, item))) {
            return item as { label: string; x: number; y: number };
          }
          const at = `${path}.data[${i}]`;
          const row = record(item, at, ["label", "x", "y"]);
          return { label: string(row.label, `${at}.label`), x: finite(row.x, `${at}.x`), y: finite(row.y, `${at}.y`) };
        }),
      };
    default: {
      if (!isCategoryKind(kind)) return refuse("readOnly", path);
      const lines = kind === "bar" || kind === "line" || kind === "area";
      record(value, path, lines ? ["type", "data", "series"] : ["type", "data"]);
      const data = rows(value.data, `${path}.data`, before.data);
      if (!("series" in value)) return { type: kind, data };
      const old = Array.isArray(before.series) ? before.series : [];
      const series = list(value.series, `${path}.series`).map((item, i) => {
        const at = `${path}.series[${i}]`;
        const line = record(item, at, ["name", "data"]);
        return {
          name: string(line.name, `${at}.name`),
          data: rows(line.data, `${at}.data`, old.flatMap((one) => (isRecord(one) && Array.isArray(one.data) ? one.data : []))),
        };
      });
      return { type: kind, data, series } as WidgetContent;
    }
  }
}

/** Every number with a claim, anywhere in a value. */
function marksIn(node: unknown): Json[] {
  if (Array.isArray(node)) return node.flatMap(marksIn);
  if (!isRecord(node)) return [];
  return "claim" in node && "display" in node ? [node] : Object.values(node).flatMap(marksIn);
}

type ApiContent = Extract<WidgetContent, { api: unknown }>;
type Api = ApiContent["api"];
type Pieces = NonNullable<Api["insight"]>["children"];

/** The pieces of a text of the API: words are free, a number must be one the widget already has. */
function pieces(value: unknown, path: string, marks: Json[]): Pieces {
  return list(value, path).map((item, i) => {
    const at = `${path}[${i}]`;
    if (isRecord(item) && ("claim" in item || "display" in item)) {
      const { claim, display, verified } = item;
      const mark = marks.find((one) => one.claim === claim && one.display === display && one.verified === verified);
      if (!mark) refuse("number", at);
      return { claim, display, verified };
    }
    return { text: string(record(item, at, ["text"]).text, `${at}.text`) };
  }) as Pieces;
}

/** The edit of an API widget's content, put on the widget as it is now. The API takes a text's words, a
 *  chart's type, a picture's text and fit, and the insight. Everything else is the data itself. */
function apiContent(now: ApiContent, value: Json, before: Json, path: string): ApiContent {
  record(value, path, ["type", "api"]);
  const at = `${path}.api`;
  const edited = record(value.api, at);
  const old = record(before.api, at);
  const marks = marksIn(old);
  let api: Api = now.api;
  for (const key of new Set([...Object.keys(old), ...Object.keys(edited)])) {
    if (!(key in edited) || same(edited[key], old[key])) continue;
    const here = `${at}.${key}`;
    if (!(key in old)) refuse("unknownField", here);
    if (key === "insight" && api.type !== "narrative" && api.type !== "image" && api.content !== null) {
      if (edited.insight === null) {
        api = { ...api, insight: null };
        continue;
      }
      const insight = record(edited.insight, here);
      const children = pieces(insight.children, `${here}.children`, marks);
      api = { ...api, insight: { ...api.insight, children } };
      continue;
    }
    if (key !== "content" || api.content === null) refuse("readOnly", here);
    const content = record(edited.content, here);
    const held = isRecord(old.content) ? old.content : {};
    for (const field of new Set([...Object.keys(held), ...Object.keys(content)])) {
      if (!(field in content) || same(content[field], held[field])) continue;
      const there = `${here}.${field}`;
      let next: unknown;
      // The look of an element is there once something was chosen, so it can also be added here.
      if (field === "look" && isLooked(api.type)) {
        const series = Array.isArray(held.series) ? held.series.map((one: Json) => String(one.name)) : [];
        const read = readLook(api.type, content[field], series);
        if ("wrong" in read) return refuse("expected", read.wrong ? `${there}.${read.wrong}` : there);
        api = { ...api, content: { ...api.content, look: read.look } as Api["content"] };
        continue;
      }
      if (!(field in held)) refuse("unknownField", there);
      if (api.type === "chart" && field === "chart_type") {
        next = oneOf(content[field], there, (held.allowed_chart_types as string[] | undefined) ?? []);
      } else if (api.type === "narrative" && field === "blocks") {
        next = list(content[field], there).map((item, i) => {
          const block = record(item, `${there}[${i}]`, ["type", "children"]);
          return {
            type: oneOf(block.type, `${there}[${i}].type`, ["paragraph", "heading"]),
            children: pieces(block.children, `${there}[${i}].children`, marks),
          };
        });
      } else if (api.type === "image" && field === "alt") {
        next = string(content[field], there);
      } else if (api.type === "image" && field === "fit") {
        next = oneOf(content[field], there, ["contain", "cover"]);
      } else {
        refuse(marksIn([held[field]]).length > 0 ? "number" : "readOnly", there);
      }
      api = { ...api, content: { ...api.content, [field]: next } as Api["content"] };
    }
  }
  return { ...now, api };
}

// ---- One widget ----

function sectionsOf(value: unknown, path: string): WidgetSections | undefined {
  if (value === null) return undefined;
  const node = record(value, path, ["order", "removed", "styles"]);
  const ids = (field: "order" | "removed") =>
    list(node[field], `${path}.${field}`).map((id, i) =>
      oneOf(id, `${path}.${field}[${i}]`, field === "order" ? SECTION_IDS : SECTION_IDS.filter(canRemoveSection))
    );
  const out: WidgetSections = {};
  if ("order" in node) out.order = ids("order");
  if ("removed" in node) out.removed = ids("removed");
  if ("styles" in node) {
    const styles: NonNullable<WidgetSections["styles"]> = {};
    for (const [id, item] of Object.entries(record(node.styles, `${path}.styles`))) {
      const at = `${path}.styles.${id}`;
      if (!isSectionId(id)) return refuse("unknownField", at);
      const style = record(item, at, ["size", "family", "bold", "italic", "align", "color"]);
      styles[id] = {
        ...("size" in style ? { size: oneOf(style.size, `${at}.size`, FONT_SIZES) } : {}),
        ...("family" in style ? { family: oneOf(style.family, `${at}.family`, FONT_FAMILIES) } : {}),
        ...("bold" in style ? { bold: boolean(style.bold, `${at}.bold`) } : {}),
        ...("italic" in style ? { italic: boolean(style.italic, `${at}.italic`) } : {}),
        ...("align" in style ? { align: oneOf(style.align, `${at}.align`, TEXT_ALIGNS) } : {}),
        ...("color" in style ? { color: oneOf(style.color, `${at}.color`, TEXT_COLORS) } : {}),
      };
    }
    out.styles = styles;
  }
  return out;
}

const WIDGET_FIELDS = [
  "id", "entity_type", "widget_id", "widget_instance_id", "type", "title", "description", "citation", "size",
  "frame", "hidden", "is_sample", "proposed", "content", "anatomy", "sections", "visual", "template", "legend",
];

/** The widget with its edit. A field left out of the JSON stays as it is. */
function editWidget(now: WidgetModel, node: Json, old: Json, freeform: boolean, issues: TreeIssue[]): WidgetModel {
  const name = String(old.widget_instance_id);
  const live = "api" in now.content;
  let next = now;
  const patch: WidgetPatch = {};
  const attempt = (read: () => void) => {
    try {
      read();
    } catch (error) {
      if (!(error instanceof Refused)) throw error;
      issues.push(error.issue);
    }
  };
  const changed = (key: string) => key in node && !same(node[key], old[key]);

  for (const key of Object.keys(node)) {
    if (!WIDGET_FIELDS.includes(key)) issues.push({ code: "unknownField", path: `${name}.${key}` });
  }
  // visual, template and legend are read from the content and the page (ui-tree.ts), so they follow
  // it: the visual changes with type, or chart_type for a widget of the API.
  for (const key of ["id", "entity_type", "widget_id", "is_sample", "proposed", "anatomy", "visual", "template", "legend"]) {
    if (changed(key)) issues.push({ code: "readOnly", path: `${name}.${key}` });
  }
  if (changed("title")) {
    attempt(() => {
      const title = string(node.title, `${name}.title`);
      // The API keeps a title of 1 to 200 characters.
      if (live && (title.trim() === "" || title.trim().length > 200)) refuse("expected", `${name}.title`, "1–200");
      patch.title = title;
    });
  }
  for (const key of ["description", "citation"] as const) {
    if (!changed(key)) continue;
    attempt(() => {
      // They come from the API, which takes no edit of them.
      if (live) refuse("readOnly", `${name}.${key}`);
      patch[key] = string(node[key], `${name}.${key}`);
    });
  }
  if (changed("sections")) {
    attempt(() => {
      patch.sections = sectionsOf(node.sections, `${name}.sections`);
    });
  }
  if (changed("content") || changed("type")) {
    attempt(() => {
      const path = `${name}.content`;
      const value = record(node.content ?? old.content, path);
      const before = record(old.content, path);
      // The kind is written twice, on the widget and in its content. The one that was changed counts.
      const kind = changed("type") ? node.type : value.type;
      if ("api" in now.content) {
        if (kind !== old.type) refuse("readOnly", `${name}.kind`);
        patch.content = apiContent(now.content, value, before, path);
        return;
      }
      if (!isWidgetKind(kind)) return refuse("expected", `${name}.kind`, VISUAL_KINDS.join(", "));
      // As Change visual: the same rows drawn another way.
      if (kind !== now.content.type && !(isVisualKind(kind) && isVisualKind(now.content.type))) {
        refuse("readOnly", `${name}.kind`);
      }
      patch.content = ownContent(kind, value, before, path);
      if (now.proposed) patch.proposed = false;
    });
  }
  if (changed("size") || changed("frame")) {
    attempt(() => {
      const path = `${name}.frame`;
      const size = changed("size") ? oneOf(node.size, `${name}.size`, WIDGET_SIZES) : null;
      const frame = record(node.frame ?? old.frame, path, ["x", "y", "width", "height"]);
      const was = record(old.frame, path);
      const moved = (key: string) => key in frame && frame[key] !== was[key];
      const width = moved("width")
        ? within(frame.width, `${path}.width`, MIN_WIDGET_WIDTH, MAX_WIDGET_WIDTH)
        : size && isWidgetSize(size)
          ? WIDGET_WIDTH[size]
          : widgetWidth(now);
      const height = moved("height")
        ? within(frame.height, `${path}.height`, minWidgetHeight(now), MAX_WIDGET_HEIGHT)
        : widgetHeight(now);
      if (size || moved("width") || moved("height")) Object.assign(patch, exactSizePatch(width, height, minWidgetHeight(now)));
      if (moved("x") || moved("y")) {
        // On a page the order says where a widget sits.
        if (!freeform) refuse("position", `${path}.${moved("x") ? "x" : "y"}`);
        next = {
          ...next,
          position: {
            x: moved("x") ? finite(frame.x, `${path}.x`) : now.position.x,
            y: moved("y") ? finite(frame.y, `${path}.y`) : now.position.y,
          },
        };
      }
    });
  }
  if (changed("hidden")) {
    attempt(() => {
      next = { ...next, hidden: boolean(node.hidden, `${name}.hidden`) };
    });
  }
  if (Object.keys(patch).length === 0) return next;
  next = { ...next, ...patch };
  if (now.anatomy) next.anatomy = anatomyAfterEdit(now.anatomy, patch);
  return next;
}

// ---- The report ----

interface Rows {
  /** Each page, as its rows of widget ids. */
  pages: string[][][];
  nodes: Map<string, Json>;
}

/** The widgets of a tree by page and row. Titles and numbers of pages and rows are worked out from the
 *  report, so a changed title is refused, and counts and indexes simply follow. */
function readPages(tree: Json, issues: TreeIssue[], titles?: Map<unknown, unknown>, paths?: Map<unknown, unknown>): Rows {
  const pages: string[][][] = [];
  const nodes = new Map<string, Json>();
  const titled = (node: Json, id: unknown, path: string) => {
    if (titles?.has(id) && "title" in node && node.title !== titles.get(id)) refuse("readOnly", `${path}.title`);
  };
  try {
    list(tree.routes, "routes").forEach((item, r) => {
      const route = record(item, `routes[${r}]`, ["id", "entity_type", "path", "title", "pages"]);
      titled(route, route.id, `routes[${r}]`);
      list(route.pages, `routes[${r}].pages`).forEach((entry, p) => {
        const path = `pages[${p}]`;
        const page = record(entry, path, ["id", "entity_type", "index", "path", "title", "sections"]);
        titled(page, page.id, path);
        // It has a field of its own in the properties of the page.
        if (paths?.has(page.id) && "path" in page && page.path !== paths.get(page.id)) refuse("readOnly", `${path}.path`);
        pages.push(
          list(page.sections ?? [], `${path}.sections`).map((part, s) => {
            const at = `${path}.sections[${s}]`;
            const section = record(part, at, ["id", "entity_type", "index", "title", "widgets"]);
            titled(section, section.id, at);
            return list(section.widgets ?? [], `${at}.widgets`).map((one, w) => {
              const node = record(one, `${at}.widgets[${w}]`);
              const id = string(node.widget_instance_id, `${at}.widgets[${w}].widget_instance_id`);
              if (nodes.has(id)) refuse("duplicateWidget", id);
              nodes.set(id, node);
              return id;
            });
          })
        );
      });
    });
  } catch (error) {
    if (!(error instanceof Refused)) throw error;
    issues.push(error.issue);
  }
  return { pages, nodes };
}

function titlesOf(tree: UiTree): Map<unknown, unknown> {
  return new Map<unknown, unknown>(
    tree.routes.flatMap((route) => [
      [route.id, route.title] as const,
      ...route.pages.flatMap((page) => [
        [page.id, page.title] as const,
        ...page.sections.map((section) => [section.id, section.title] as const),
      ]),
    ])
  );
}

const ROOT_FIXED = ["schema", "id", "entity_type", "version", "status", "query", "title", "settings"];
const ROOT_FIELDS = [...ROOT_FIXED, "layout_mode", "orientation", "counts", "routes"];

/** Applies an edit of one page's or one widget's JSON. The rest of the report is taken as `base` has it. */
export function applyScopedTree(
  text: string,
  base: UiTree,
  scope: UiTreeScope,
  current: Omit<TreeChange, "removed">
): TreeEditResult {
  let part: unknown;
  try {
    part = JSON.parse(text, fromOlder);
  } catch (error) {
    // Read here, so the line is the one in the text the person sees.
    return { ok: false, issues: [{ code: "syntax", path: "", detail: errorLine(error, text) }] };
  }
  if (!isRecord(part)) return { ok: false, issues: [{ code: "expected", path: "JSON", detail: "{ … }" }] };
  return applyUiTree(JSON.stringify(withScopeNode(base, scope, part)), base, current);
}

export function applyUiTree(text: string, base: UiTree, current: Omit<TreeChange, "removed">): TreeEditResult {
  let edited: unknown;
  try {
    edited = JSON.parse(text, fromOlder);
  } catch (error) {
    return { ok: false, issues: [{ code: "syntax", path: "", detail: errorLine(error, text) }] };
  }
  const issues: TreeIssue[] = [];
  if (!isRecord(edited)) return { ok: false, issues: [{ code: "expected", path: "JSON", detail: "{ … }" }] };
  // As the JSON reads back: without the fields that are undefined.
  const start = JSON.parse(JSON.stringify(base)) as Json;

  for (const key of Object.keys(edited)) {
    if (!ROOT_FIELDS.includes(key)) issues.push({ code: "unknownField", path: key });
    else if (ROOT_FIXED.includes(key) && !same(edited[key], start[key])) issues.push({ code: "readOnly", path: key });
  }
  let { layoutMode, orientation, minPages } = current;
  try {
    if ("layout_mode" in edited && edited.layout_mode !== start.layout_mode) {
      layoutMode = oneOf(edited.layout_mode, "layout_mode", LAYOUT_MODES);
    }
    if ("orientation" in edited && edited.orientation !== start.orientation) {
      orientation = oneOf(edited.orientation, "orientation", PAGE_ORIENTATIONS);
    }
  } catch (error) {
    if (!(error instanceof Refused)) throw error;
    issues.push(error.issue);
  }

  const before = readPages(start, []);
  const after = readPages(edited, issues, titlesOf(base), new Map(base.routes.flatMap((route) => route.pages.map((page) => [page.id, page.path] as const))));
  if (issues.some((issue) => issue.code === "expected" || issue.code === "duplicateWidget")) return { ok: false, issues };
  for (const id of after.nodes.keys()) if (!before.nodes.has(id)) issues.push({ code: "unknownWidget", path: id });

  const idOf = (widget: WidgetModel) => widget.instanceId ?? widget.id;
  const freeform = base.layout_mode === "freeform";
  const removed: TreeChange["removed"] = [];
  let widgets: WidgetModel[] = [];
  current.widgets.forEach((widget, index) => {
    const id = idOf(widget);
    const old = before.nodes.get(id);
    const node = after.nodes.get(id);
    // Not in the JSON the edit started from: added on the canvas meanwhile.
    if (!old) widgets.push(widget);
    else if (!node) removed.push({ widget, index });
    else widgets.push(editWidget(widget, node, old, freeform, issues));
  });
  if (issues.length > 0) return { ok: false, issues };

  if (!freeform) {
    // The pages without the widgets that were taken out, so a delete on its own moves nothing.
    const stays = (pages: string[][][]) =>
      pages
        .map((page) => page.map((row) => row.filter((id) => after.nodes.has(id))).filter((row) => row.length > 0))
        .filter((page) => page.length > 0);
    const was = stays(before.pages);
    const now = stays(after.pages);
    const order = now.flat(2);
    if (!same(order, was.flat(2))) {
      const at = new Map(order.map((id, index) => [id, index]));
      const place = (widget: WidgetModel) => at.get(idOf(widget)) ?? Infinity;
      widgets = widgets
        .map((widget, index) => ({ widget, index }))
        .sort((a, b) => (place(a.widget) === place(b.widget) ? a.index - b.index : place(a.widget) - place(b.widget)))
        .map(({ widget }) => widget);
    }

    const ids = (page: string[][] | undefined) => page?.flat() ?? [];
    const rowStarts = new Set(was.flatMap((page) => page.map((row) => row[0])));
    const flags = new Map(current.widgets.map((widget) => [idOf(widget), widget.pageBreakBefore === true]));
    const startsPage = new Map<string, boolean>();
    const startsRow = new Map<string, boolean>();
    now.forEach((page, p) => {
      // A page that changed, or that follows one that did, starts where the JSON says. Any other keeps
      // filling up from the page after it.
      const changed = !same(ids(page), ids(was[p])) || !same(ids(now[p - 1]), ids(was[p - 1]));
      page.forEach((row, r) =>
        row.forEach((id, w) => {
          if (r === 0 && w === 0) {
            // The widget that started this page may be the one taken out: the next one starts it.
            const home = before.pages.find((one) => one.flat().includes(id));
            startsPage.set(id, p > 0 && (changed || flags.get(id) === true || flags.get(home?.flat()[0] ?? "") === true));
          } else {
            if (base.layout_mode === "multi") startsPage.set(id, false);
            if (w > 0) startsRow.set(id, false);
            else if (!rowStarts.has(id)) startsRow.set(id, true);
          }
        })
      );
    });
    widgets = widgets.map((widget) => {
      const id = idOf(widget);
      const page = base.layout_mode === "multi" ? startsPage.get(id) : undefined;
      const row = startsRow.get(id);
      const next = { ...widget };
      if (page !== undefined && page !== (widget.pageBreakBefore === true)) next.pageBreakBefore = page || undefined;
      if (row !== undefined && row !== (widget.rowBreakBefore === true)) next.rowBreakBefore = row || undefined;
      return next.pageBreakBefore === widget.pageBreakBefore && next.rowBreakBefore === widget.rowBreakBefore
        ? widget
        : next;
    });

    if (base.layout_mode === "multi" && after.pages.length !== before.pages.length) {
      // A page added in the JSON is kept though it is blank. One taken out goes.
      minPages = after.pages.length > before.pages.length ? after.pages.length : Math.min(minPages, after.pages.length);
    }
  }
  return { ok: true, change: { widgets, removed, minPages, layoutMode, orientation } };
}
