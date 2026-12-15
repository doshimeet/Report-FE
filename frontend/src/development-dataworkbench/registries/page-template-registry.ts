// Creates the widgets of a page template (R-29): the domain holds the structure only, so the titles
// and placeholder copy (message catalogue, R-23) and the widget defaults (registry, so charts keep
// their labelled sample data, R-37) are put together here.

import { templateSlots, type PageTemplate } from "@/development-dataworkbench/domain/page-template";
import type { WidgetDraft, WidgetSize } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";
import { getWidgetDefinition } from "@/development-dataworkbench/registries/widget-registry";

export interface TemplateWidget {
  size: WidgetSize;
  draft: WidgetDraft;
}

export function createTemplateWidgets(template: PageTemplate): TemplateWidget[] {
  const copy = messages.pageTemplate.content[template.id];
  return templateSlots(template).map((slot, index) => {
    const base = getWidgetDefinition(slot.kind).create();
    const entry = copy[index];
    if (slot.kind === "text") {
      // Placeholder text is marked as sample, so the "Sample data" marker shows (R-37).
      return {
        size: slot.size,
        draft: {
          ...base,
          title: entry.title,
          content: { kind: "text", body: entry.body ?? "" },
          isSample: true,
        },
      };
    }
    return { size: slot.size, draft: { ...base, title: entry.title } };
  });
}
