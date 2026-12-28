// Pure TypeScript: no React in the domain layer (R-28).
//
// The IDs of the pages and the sections of the canvas (owner request 2026-12-24: an ID for each entity, which
// stays when things move). Both are worked out from the widgets, so nothing stores them as such. Each widget
// keeps the IDs of the page and the section it is on. A page is the one most of its widgets were on before, so
// it stays the same page when it moves, and when a widget is added, moved or removed.

export interface Place {
  page_id: string;
  section_id: string;
}
/** By the ID of the widget. */
export type Places = Record<string, Place>;

export interface SettledPlaces {
  /** The pages in order, each with the IDs of its sections in order. */
  pages: { id: string; sections: string[] }[];
  /** Where each widget is now. */
  places: Places;
}

/** One ID for each group of widgets, and never one ID for two groups. */
function settle(groups: string[][], held: (widgetId: string) => string | undefined, prefix: "pag" | "sec"): string[] {
  const claims = groups.flatMap((group, at) => {
    const count = new Map<string, number>();
    for (const widgetId of group) {
      const id = held(widgetId);
      if (id) count.set(id, (count.get(id) ?? 0) + 1);
    }
    return [...count].map(([id, widgets]) => ({ at, id, widgets }));
  });
  // The group with the most widgets of a page is that page. Of two with as many, the first.
  claims.sort((a, b) => b.widgets - a.widgets || a.at - b.at);
  const ids: (string | undefined)[] = groups.map(() => undefined);
  const taken = new Set<string>();
  for (const { at, id } of claims) {
    if (ids[at] || taken.has(id)) continue;
    ids[at] = id;
    taken.add(id);
  }
  return groups.map((group, at) => {
    const known = ids[at];
    if (known) return known;
    // New: named after its first widget, so it is the same however often it is worked out before it is kept.
    const base = group.length > 0 ? `${prefix}_${group[0].replace(/^[a-z]+_/, "").replace(/\W/g, "_")}` : `${prefix}_blank_${at + 1}`;
    let id = base;
    for (let n = 2; taken.has(id); n += 1) id = `${base}_${n}`;
    taken.add(id);
    return id;
  });
}

/** pages: the widget IDs of each section of each page. held: where the widgets were. */
export function settlePlaces(pages: string[][][], held: Places): SettledPlaces {
  const pageIds = settle(pages.map((sections) => sections.flat()), (id) => held[id]?.page_id, "pag");
  const sectionIds = settle(pages.flat(), (id) => held[id]?.section_id, "sec");
  const places: Places = {};
  let next = 0;
  return {
    pages: pages.map((sections, at) => ({
      id: pageIds[at],
      sections: sections.map((widgetIds) => {
        const section_id = sectionIds[next];
        next += 1;
        for (const id of widgetIds) places[id] = { page_id: pageIds[at], section_id };
        return section_id;
      }),
    })),
    places,
  };
}

/** True when every widget of `now` is held at the same place. */
export function samePlaces(now: Places, held: Places): boolean {
  return Object.entries(now).every(([id, at]) => held[id]?.page_id === at.page_id && held[id]?.section_id === at.section_id);
}
