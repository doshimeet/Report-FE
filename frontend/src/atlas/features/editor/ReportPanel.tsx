import { useId, type KeyboardEvent, type ReactNode } from "react";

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
      className="z-20 flex shrink-0 flex-col overflow-hidden border-border bg-card motion-safe:transition-[width] motion-safe:duration-300 data-[open=true]:border-s"
      data-open={open}
    >
      <div className="flex min-h-0 w-[20rem] flex-1 flex-col">
        <div className="border-b border-border p-3">
          <div
            role="tablist"
            aria-label={messages.editorShell.tabsLabel}
            className="grid grid-cols-3 rounded-full bg-muted p-1"
          >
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
                  className={`rounded-full py-1.5 text-xs transition-colors ${FOCUS} ${
                    selected
                      ? "bg-navy font-bold text-white shadow-xs"
                      : "font-medium text-ink-muted hover:text-ink"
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
            className="min-h-0 flex-1 flex-col overflow-y-auto data-[shown=true]:flex"
            data-shown={tab === item}
          >
            {panels[item]}
          </div>
        ))}
      </div>
    </aside>
  );
}
