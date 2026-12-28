// A widget as the API holds it, turned into the editor's own widget. The canvas (backend.ts) and the
// chat (chat-live.ts) both draw API widgets through it, so a widget looks the same in both.

import { LIVE_KIND_OF, WIDGET_GAP, WIDGET_HEIGHT, fitsContent, startHeight, type WidgetModel } from "@/development-dataworkbench/domain/widget";
import { EMPTY_TAGS, newAnatomy } from "@/development-dataworkbench/domain/widget-anatomy";
import { messages } from "@/development-dataworkbench/platform/messages";
import type { ApiWidget } from "@/development-dataworkbench/services";

const m = messages.live;

/** The height a widget starts at: the one the API holds, or its element's own, with room for a comment. */
export function heightOf(api: ApiWidget): number {
  const kind = LIVE_KIND_OF[api.type];
  if (api.layout?.height_px) return api.layout.height_px;
  const comment = api.insight && api.type !== "combined" && !fitsContent({ content: { type: kind, api } }) ? 70 : 0;
  return startHeight(kind) + comment;
}

/** `index` stacks it on the canvas; `startsPage` puts a page break before it; `template` is the page
 *  template of its page, when the report was planned from templates. */
export function toModel(api: ApiWidget, index: number, startsPage: boolean, template?: string): WidgetModel {
  const { plan } = api;
  const height = heightOf(api);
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
  };
}
