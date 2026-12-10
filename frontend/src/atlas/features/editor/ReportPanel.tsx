import { useId, useState, type KeyboardEvent, type ReactNode } from "react";

import { messages } from "@/atlas/platform/messages";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-ring";

export type ReportPanelTab = "outline" | "add" | "properties";
const TABS: ReportPanelTab[] = ["outline", "add", "properties"];

// Presentational (R-27). The report panel on the right of the canvas: 20rem, three segmented tabs
// (Outline, Add, Properties) over one panel each. The caller owns the tab, so selecting a widget can
// switch to Properties. The tabs follow the WAI-ARIA tabs pattern (arrow keys move between them).
// Closed, the width goes to 0 and the panel is `inert`, so its controls leave the tab order and the
// accessibility tree. The width change is a transition only under `motion-safe`. PROPOSED sizes (R-35).
export function ReportPanel({
  id,
  open,
  tab,
  onTab,
  outline,
  add,
  properties,
}: {
  id: string;
  open: boolean;
  tab: ReportPanelTab;
  onTab: (tab: ReportPanelTab) => void;
  outline: ReactNode;
  add: ReactNode;
  properties: ReactNode;
}) {
  const baseId = useId();
  const labels: Record<ReportPanelTab, string> = {
    outline: messages.editorShell.tabOutline,
    add: messages.editorShell.tabAdd,
    properties: messages.editorShell.tabProperties,
  };
  const panels: Record<ReportPanelTab, ReactNode> = { outline, add, properties };
  // Which way the panels move when the tab changes: a later tab slides in from the end, an earlier
  // one from the start, so the three read as one strip. Adjusted while rendering, not in an effect.
  const [shownTab, setShownTab] = useState(tab);
  const [direction, setDirection] = useState<"forward" | "back">("forward");
  if (tab !== shownTab) {
    setDirection(TABS.indexOf(tab) > TABS.indexOf(shownTab) ? "forward" : "back");
    setShownTab(tab);
  }
  const tabIndex = TABS.indexOf(tab);

  function onKeyDown(event: KeyboardEvent, current: ReportPanelTab) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const step = event.key === "ArrowRight" ? 1 : TABS.length - 1;
    const next = TABS[(TABS.indexOf(current) + step) % TABS.length];
    onTab(next);
    document.getElementById(`${baseId}-tab-${next}`)?.focus();
  }

  return (
    <aside
      id={id}
      aria-label={messages.outline.paneLabel}
      inert={!open}
      style={{ width: open ? "20rem" : 0 }}
      className="z-20 flex shrink-0 flex-col overflow-hidden border-border panel-sky motion-safe:transition-[width] motion-safe:duration-300 data-[open=true]:border-s"
      data-open={open}
    >
      <div className="flex min-h-0 w-[20rem] flex-1 flex-col">
        <div className="border-b border-border p-3">
          <div
            role="tablist"
            aria-label={messages.editorShell.tabsLabel}
            className="relative grid grid-cols-3 rounded-full bg-muted p-1"
          >
            {/* The selected tab's pill slides between the tabs instead of jumping. Decorative. */}
            <span
              aria-hidden
              className="absolute inset-y-1 start-1 rounded-full bg-navy shadow-xs motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                width: "calc((100% - 0.5rem) / 3)",
                transform: `translateX(${tabIndex * 100}%)`,
              }}
            />
            {TABS.map((item) => {
              const selected = tab === item;
              return (
                <button
                  key={item}
                  type="button"
                  role="tab"
                  id={`${baseId}-tab-${item}`}
                  aria-selected={selected}
                  aria-controls={`${baseId}-panel-${item}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => onTab(item)}
                  onKeyDown={(event) => onKeyDown(event, item)}
                  className={`relative rounded-full py-1.5 text-xs transition-colors duration-300 ${FOCUS} ${
                    selected ? "font-bold text-white" : "font-medium text-ink-muted hover:text-ink"
                  }`}
                >
                  {labels[item]}
                </button>
              );
            })}
          </div>
        </div>
        {TABS.map((item) => (
          <div
            key={item}
            role="tabpanel"
            id={`${baseId}-panel-${item}`}
            aria-labelledby={`${baseId}-tab-${item}`}
            hidden={tab !== item}
            // Each time a panel is shown it fades and slides in a little, from the side of its tab.
            className="relative min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain data-[shown=true]:flex motion-safe:data-[shown=true]:animate-in motion-safe:data-[shown=true]:fade-in-0 motion-safe:data-[shown=true]:duration-300 motion-safe:data-[dir=forward]:slide-in-from-right-3 motion-safe:data-[dir=back]:slide-in-from-left-3"
            data-shown={tab === item}
            data-dir={direction}
          >
            {panels[item]}
          </div>
        ))}
      </div>
    </aside>
  );
}
