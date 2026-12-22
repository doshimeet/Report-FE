import { useMemo, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "cn";

import { rowsOf } from "@/development-dataworkbench/domain/element-rows";
import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";
import type { ApiReport, CombinedContent } from "@/development-dataworkbench/services";

import { ElementView, Pieces, type ElementPart } from "./ElementView";
import { inNames } from "./text";

const grows = (type: string) => ["chart", "map"].includes(type);

/**
 * The content of a widget the API made, once it has data. The workbench draws its canvas with this too: it
 * passes `renderElement` and `elementProps` to add its own controls, so a dashboard looks the same where it
 * is edited and where it is only read.
 */
export function WidgetContent({
  widget,
  claims,
  bare = false,
  renderElement = (part) => <ElementView {...part} />,
  elementProps,
}: {
  widget: WidgetModel;
  claims: ApiReport["claims"] | undefined;
  bare?: boolean;
  renderElement?: (part: ElementPart) => ReactNode;
  /** More attributes for the box of an element in a combined widget. */
  elementProps?: (at: number) => HTMLAttributes<HTMLDivElement>;
}) {
  // A number in the name of an indicator is part of the name, as the API counts it.
  const named = useMemo(() => inNames(Object.values(claims ?? {}).map((claim) => claim.indicator)), [claims]);
  if (!("api" in widget.content)) return null;
  const { api } = widget.content;
  if (!api.content) return null;
  const count = api.verified;
  const combined = api.type === "combined" ? (api.content as CombinedContent) : null;
  // A widget that mixes indicators says what each element shows.
  const planned = api.plan?.elements ?? [];
  const mixes = planned.some((element) => element.indicator);
  return (
    // A container, so what is inside sizes to the widget, not the screen (owner request 2026-12-14).
    // In a small widget the parts keep their least heights, one under the other, and the widget scrolls.
    <div className={cn("@container flex flex-col gap-3", ["chart", "map", "image", "kpi", "combined"].includes(api.type) && "h-full")}>
      {combined ? (
        // Elements beside each other share a row (owner request 2026-12-20). A narrow widget puts them one under the other.
        rowsOf(combined.elements).map((row) => (
          <div
            key={row[0].at}
            className={cn("flex min-w-0 flex-col gap-3 @[16rem]:flex-row", row.some(({ item }) => grows(item.type)) && "flex-1")}
          >
            {row.map(({ item: element, at }) => {
              const { className, ...more } = elementProps?.(at) ?? {};
              return (
                <div
                  key={at}
                  data-at={at}
                  data-element={element.type}
                  {...more}
                  className={cn("flex min-w-0 flex-1 basis-0 flex-col gap-3 rounded-md", grows(element.type) && "min-h-48", className)}
                >
                  {mixes && element.type !== "image" ? (
                    <p className="-mb-1.5 text-xs font-semibold break-words text-ink-muted">
                      {planned[at]?.indicator?.name ?? api.plan?.indicator.name}
                    </p>
                  ) : null}
                  {renderElement({ widget, api: { ...api, type: element.type, content: element.content }, named, at, bare })}
                </div>
              );
            })}
          </div>
        ))
      ) : (
        <div data-at={0} className="flex h-full min-h-0 min-w-0 flex-col gap-3">
          {renderElement({ widget, api, named, at: null, bare })}
        </div>
      )}
      {api.insight && api.insight.children.length > 0 ? (
        <p className={cn("text-sm break-words", !bare && "rounded-lg bg-tint px-3 py-2")}>
          <Pieces pieces={api.insight.children} widgetId={api.id} named={named} />
        </p>
      ) : null}
      {count && count.n < count.m ? (
        <p className="text-sm font-semibold text-error">{messages.live.verifiedCount(count.n, count.m)}</p>
      ) : null}
    </div>
  );
}
