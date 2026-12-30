// A widget as the API holds it, turned into the editor's own widget. The canvas (backend.ts) and the
// chat (chat-live.ts) both draw API widgets through it, so a widget looks the same in both.

import { LIVE_KIND_OF, WIDGET_GAP, WIDGET_HEIGHT, fitsContent, startHeight, type WidgetModel } from "@/development-dataworkbench/domain/widget";
import { EMPTY_TAGS, newAnatomy } from "@/development-dataworkbench/domain/widget-anatomy";
import { SECTION_IDS, isSectionId, sectionOrder, type SectionId, type SectionStyle, type WidgetSections } from "@/development-dataworkbench/domain/widget-sections";
import { messages } from "@/development-dataworkbench/platform/messages";
import type { ApiWidget, ApiWidgetLayout } from "@/development-dataworkbench/services";

const m = messages.live;

/** The height a widget starts at: the one the API holds, or its element's own, with room for a comment. */
export function heightOf(api: ApiWidget): number {
  const kind = LIVE_KIND_OF[api.type];
  if (api.layout?.height_px) return api.layout.height_px;
  const comment = api.insight && api.type !== "combined" && !fitsContent({ content: { type: kind, api } }) ? 70 : 0;
  return startHeight(kind) + comment;
}

const STYLED = ["title", "source"] as const;
const STYLE_KEYS = ["size", "family", "bold", "italic", "align", "color"] as const;

/** What was chosen of a format, its fields always in the same order, or null for the usual look. */
function chosenStyle(style: { [K in keyof SectionStyle]: SectionStyle[K] | null } | null | undefined): SectionStyle | null {
  const chosen = STYLE_KEYS.flatMap((key) => (style?.[key] == null ? [] : [[key, style[key]]]));
  return chosen.length > 0 ? (Object.fromEntries(chosen) as SectionStyle) : null;
}

/** The parts of a widget as the API keeps them: null for what is as usual. The format of its content is not here,
 *  as a text has its own (TextContent.style). Two that are the same have the same JSON. */
export function sectionsLayout(sections: WidgetSections | undefined): Required<Pick<ApiWidgetLayout, "sections" | "removed_sections" | "section_styles">> {
  const order = sectionOrder(sections);
  const removed = STYLED.filter((id) => sections?.removed?.includes(id));
  const styles = STYLED.flatMap((id) => {
    const style = chosenStyle(sections?.styles?.[id]);
    return style ? [[id, style]] : [];
  });
  return {
    sections: order.every((id, at) => id === SECTION_IDS[at]) ? null : order,
    removed_sections: removed.length > 0 ? removed : null,
    section_styles: styles.length > 0 ? Object.fromEntries(styles) : null,
  };
}

/** The parts of a widget from its layout in the API, or undefined when they are as usual. */
export function sectionsOfLayout(layout: ApiWidgetLayout | null | undefined): WidgetSections | undefined {
  const order = layout?.sections?.filter(isSectionId);
  const removed = layout?.removed_sections;
  const styles: Partial<Record<SectionId, SectionStyle>> = {};
  for (const id of STYLED) {
    const style = chosenStyle(layout?.section_styles?.[id]);
    if (style) styles[id] = style;
  }
  const styled = Object.keys(styles).length > 0;
  if (!order?.length && !removed?.length && !styled) return undefined;
  return { ...(order?.length ? { order } : {}), ...(removed?.length ? { removed } : {}), ...(styled ? { styles } : {}) };
}

/** `index` stacks it on the canvas; `startsPage` puts a page break before it; `template` is the page
 *  template of its page, when the report was planned from templates. */
export function toModel(api: ApiWidget, index: number, startsPage: boolean, template?: string): WidgetModel {
  const { plan } = api;
  const height = heightOf(api);
  const sections = sectionsOfLayout(api.layout);
  return {
    id: api.id,
    position: { x: 40, y: 40 + index * (WIDGET_HEIGHT + WIDGET_GAP) },
    size: api.width,
    title: api.title,
    // Until the data is there, the plan says what the widget will show.
    description:
      api.content === null && plan
        ? m.plan(
            plan.indicator.name ?? plan.indicator.id,
            plan.economies.join(", "),
            plan.period.from,
            plan.period.to
          )
        : "",
    citation: api.source_line ?? "",
    content: { type: LIVE_KIND_OF[api.type], api },
    isSample: false,
    hidden: api.state === "hidden",
    // No data yet: the editor shows it as a proposed widget.
    proposed: api.content === null,
    // The anatomy (design 6.3). The API returns no widget version, creator, reviewer or data
    // version yet, so those stay null (R-39). A widget with a plan was generated from a source; one
    // without is a text written by hand.
    anatomy: newAnatomy({
      authorship: plan ? "generated" : "user-authored",
      createdBy: null,
      createdAt: null,
      tags: plan
        ? { topics: [], economies: plan.economies, indicators: [plan.indicator.name ?? plan.indicator.id] }
        : EMPTY_TAGS,
    }),
    ...(height !== WIDGET_HEIGHT ? { height } : {}),
    ...(startsPage ? { pageBreakBefore: true } : {}),
    ...(template ? { template } : {}),
    ...(sections ? { sections } : {}),
  };
}
