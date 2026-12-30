import { useRouter } from "next/router";
import { SlidersHorizontal } from "lucide-react";

import { LENS_SCOPES, isLensScope } from "@/development-dataworkbench/domain/lens";
import { messages } from "@/development-dataworkbench/platform/messages";
import { ROUTES } from "@/development-dataworkbench/platform/routes";
import { useJourneyStore } from "@/development-dataworkbench/state/journey-store";
import { useViewStore } from "@/development-dataworkbench/state/view-store";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

const m = messages.workspaceBar;

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

// The workspace bar's lens controls: an icon to edit the lens (back to step 1 of Get started, with
// "Keep my current lens" offered there), then My lens, Jobs lens and Full lens as a pill switch.
export function LensSwitch() {
  const router = useRouter();
  const changeLens = useJourneyStore((state) => state.changeLens);
  const scope = useViewStore((state) => state.lensScope);
  const setScope = useViewStore((state) => state.setLensScope);
  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        aria-label={m.editLens}
        title={m.editLens}
        onClick={() => {
          changeLens();
          void router.push(ROUTES.start);
        }}
        className={`inline-flex size-9 shrink-0 items-center justify-center rounded-button text-white hover:bg-white/10 ${FOCUS}`}
      >
        <SlidersHorizontal aria-hidden className="size-[18px] text-splash" />
      </button>
      <ToggleGroup
        type="single"
        spacing={0}
        value={scope}
        aria-label={m.lensGroup}
        onValueChange={(value) => {
          if (isLensScope(value)) setScope(value);
        }}
        className="flex shrink-0 items-center rounded-sm bg-page p-1"
      >
        {LENS_SCOPES.map((item) => (
          <ToggleGroupItem
            key={item}
            value={item}
            aria-label={m.lenses[item]}
            title={m.lensHints[item]}
            className={`h-auto rounded-button px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-ink-muted hover:bg-transparent hover:text-ink data-[state=on]:bg-white data-[state=on]:font-bold data-[state=on]:text-navy data-[state=on]:shadow-sm ${FOCUS}`}
          >
            {m.lenses[item]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}
