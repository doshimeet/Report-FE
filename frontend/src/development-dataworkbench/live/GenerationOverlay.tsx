import { Loader } from "lucide-react";

import { StructurePreview } from "@/development-dataworkbench/features/widget-builder/StructurePreview";
import { getPageTemplate } from "@/development-dataworkbench/domain/page-template";
import { TemplateDiagram } from "@/development-dataworkbench/features/editor/PageTemplatePanel";
import { messages } from "@/development-dataworkbench/platform/messages";
import { useGenerationStore } from "@/development-dataworkbench/state/generation-store";

import { useLive } from "./backend";

const m = messages.live.building;

// What a guided report shows while the API makes it (owner request 2026-12-14): "Generating the data and
// layout", with how far it has got, over the whole canvas. The canvas stays covered until the report is
// finished (owner request 2026-12-14), so no empty or half-filled page shows behind it. Until the API's
// plan arrives, the pages chosen in the guided flow are drawn as outlines, so the layout is in view at once.
// Polite status, not an alert (R-19); the shimmer stops when reduced motion is asked for (R-20).
export function GenerationOverlay() {
  const building = useLive((state) => state.building);
  const stages = useGenerationStore((state) => state.stages);
  if (!building) return null;
  const all = Object.values(stages);
  const done = all.filter((stage) => stage === "done" || stage === "failed").length;
  const detail = building.phase === "planning" ? m.planning : m.fetching(done, all.length);
  const { plan } = building;
  return (
    <div
      data-print-hide
      className="absolute inset-0 z-20 flex items-center justify-center bg-page px-3"
    >
      <div
        role="status"
        className="flex w-full max-w-xl flex-col gap-3 rounded-2xl border border-line bg-card px-4 py-3 shadow-lg"
      >
        <div className="flex items-start gap-3">
          <Loader aria-hidden className="mt-0.5 size-5 shrink-0 text-info motion-safe:animate-spin" />
          <div className="flex min-w-0 flex-col gap-0.5">
            <p className="text-base font-semibold text-ink-heading">{m.title}</p>
            <p className="text-sm text-ink-muted">{detail}</p>
          </div>
        </div>
        <div className="flex flex-col gap-2">
            <p className="text-xs font-semibold text-ink-muted">{plan.widgets ? m.widgets : plan.freeform ? m.freeform : m.preview}</p>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2" aria-hidden>
              {plan.widgets
                ? plan.widgets.map((widget) => (
                    <li key={widget.id} className="motion-safe:animate-pulse">
                      <StructurePreview elements={widget.elements} />
                    </li>
                  ))
                : plan.freeform
                ? [0, 1, 2].map((at) => (
                    <li key={at} className="aspect-[8/7] rounded-lg bg-surface-2 motion-safe:animate-pulse" />
                  ))
                : plan.templates.map((id, at) => (
                    <li key={`${id}-${at}`} className="motion-safe:animate-pulse">
                      <TemplateDiagram template={getPageTemplate(id)} />
                    </li>
                  ))}
            </ul>
        </div>
      </div>
    </div>
  );
}
