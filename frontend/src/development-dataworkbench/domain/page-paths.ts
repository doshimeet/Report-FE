// Pure TypeScript: no React in the domain layer (R-28).
//
// The address of each page inside the application the report is published as (owner request 2026-12-24), such as
// "/gdp-per-capita". It is relative: the product that shows the report puts its own address before it. A page
// gets one from the title of its first widget, and keeps it when the page moves or that title changes.

/** By the ID of the page. */
export type PagePaths = Record<string, string>;

export const MOST_PATH = 80;
/** The length an address made from a title is cut to, at the end of a word. PROPOSED (R-35). */
const MOST_MADE = 48;

/** The words of a text as an address without its slash: "GDP growth, 2020" gives "gdp-growth-2020". */
export function slugOf(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function madeFrom(title: string, index: number): string {
  const slug = slugOf(title);
  if (slug === "") return `/page-${index + 1}`;
  if (slug.length <= MOST_MADE) return `/${slug}`;
  const cut = slug.slice(0, MOST_MADE + 1);
  const end = cut.lastIndexOf("-");
  return `/${end > 0 ? cut.slice(0, end) : slug.slice(0, MOST_MADE)}`;
}

/** An address for each page: the one it has, or a new one no other page has. */
export function settlePaths(pages: { id: string; title: string }[], held: PagePaths): PagePaths {
  const paths: PagePaths = {};
  const taken = new Set<string>();
  for (const { id } of pages) {
    const path = held[id];
    if (!path || taken.has(path)) continue;
    paths[id] = path;
    taken.add(path);
  }
  pages.forEach(({ id, title }, index) => {
    if (paths[id]) return;
    const base = madeFrom(title, index);
    let path = base;
    for (let n = 2; taken.has(path); n += 1) path = `${base}-${n}`;
    paths[id] = path;
    taken.add(path);
  });
  return paths;
}

/** What the person typed as an address. Null when nothing of it can be one. */
export function pathOf(typed: string): string | null {
  const slug = slugOf(typed).slice(0, MOST_PATH - 1).replace(/-+$/, "");
  return slug === "" ? null : `/${slug}`;
}

export function samePaths(now: PagePaths, held: PagePaths): boolean {
  return Object.entries(now).every(([id, path]) => held[id] === path);
}
