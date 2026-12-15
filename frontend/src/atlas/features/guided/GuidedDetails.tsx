import { LENGTHS, TONES } from "@/atlas/domain/request";
import { messages } from "@/atlas/platform/messages";
import { Input } from "@/components/ui/input";

import { GuidedData } from "./GuidedData";
import { layoutNames, reportTypes } from "./review-labels";
import type { GuidedIntakeFlow } from "./use-guided-intake";

const m = messages.guidedIntake;
const field = "flex min-w-0 flex-col gap-2 text-sm font-semibold text-ink-heading";
const select = "h-11 w-full rounded-md border border-input bg-card px-3 text-base focus-visible:outline-2 focus-visible:outline-ring";
export function GuidedDetails({ flow }: { flow: GuidedIntakeFlow }) {
  return (
    <fieldset disabled={flow.pending} aria-label="Guided report details" className="grid min-w-0 gap-6">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={field}>
          {m.reportType}
          <select className={select} value={flow.format} onChange={(event) => flow.changeDetails({ format: event.target.value })}>
            {reportTypes.map(({ id, label }) => <option key={id} value={id.replaceAll("-", "_")}>{label}</option>)}
          </select>
        </label>
        <label className={field}>
          Layout
          <select className={select} value={flow.layout}
            onChange={(event) => flow.changeDetails({ layout: event.target.value === "canvas" ? "canvas" : "document" })}>
            <option value="document">{layoutNames.document}</option><option value="canvas">{layoutNames.canvas}</option>
          </select>
        </label>
      </div>
      <GuidedData flow={flow} />
      <fieldset className="min-w-0 border-t border-border pt-4">
        <legend className="pr-3 font-bold text-ink-heading">{m.writing}</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className={field}>
            {m.audience}
            <Input className="h-11 text-base" value={flow.audience} maxLength={200}
              onChange={(event) => flow.changeDetails({ audience: event.target.value })} />
          </label>
          <label className={field}>
            {messages.request.tone}
            <select className={select} value={flow.tone} onChange={(event) => flow.changeDetails({ tone: event.target.value })}>
              <option value=""> </option>
              {TONES.map((tone) => <option key={tone}>{tone}</option>)}
            </select>
          </label>
          <label className={field}>
            {messages.request.length}
            <select className={select} value={flow.length} onChange={(event) => flow.changeDetails({ length: event.target.value })}>
              <option value=""> </option>
              {LENGTHS.map((length) => <option key={length}>{length}</option>)}
            </select>
          </label>
        </div>
        <p className="mt-2 text-sm text-ink-muted">{m.writingIntro}</p>
      </fieldset>
    </fieldset>
  );
}
