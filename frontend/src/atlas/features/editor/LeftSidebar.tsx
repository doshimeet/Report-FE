import { useId, useState, type KeyboardEvent, type ReactNode } from "react";

import { messages } from "@/atlas/platform/messages";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-ring";

type Tab = "outline" | "add";
const TABS: Tab[] = ["outline", "add"];

// Presentational (R-27). The left sidebar: 260px, two segmented tabs (Outline and Add) over one panel
// each. The tabs follow the WAI-ARIA tabs pattern (arrow keys move between them). Closed, the width
// goes to 0 and the sidebar is `inert`, so its controls leave the tab order and the accessibility
// tree. The width change is a transition only under `motion-safe`. PROPOSED sizes (R-35).
export function LeftSidebar({
  id,
  open,
  outline,
  add,
}: {
  id: string;
  open: boolean;
  outline: ReactNode;
  add: ReactNode;
}) {
  const baseId = useId();
  const [tab, setTab] = useState<Tab>("outline");

  function onKeyDown(event: KeyboardEvent, current: Tab) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const next = TABS[(TABS.indexOf(current) + 1) % TABS.length];
    setTab(next);
    document.getElementById(`${baseId}-tab-${next}`)?.focus();
  }

  return (
    <aside
      id={id}
      aria-label={messages.outline.paneLabel}
      inert={!open}
      style={{ width: open ? "16.25rem" : 0 }}
      className="z-20 flex shrink-0 flex-col overflow-hidden border-border bg-card motion-safe:transition-[width] motion-safe:duration-300 data-[open=true]:border-e"
      data-open={open}
    >
      <div className="flex min-h-0 w-[16.25rem] flex-1 flex-col">
        <div className="border-b border-border p-3">
          <div
            role="tablist"
            aria-label={messages.editorShell.tabsLabel}
            className="grid grid-cols-2 rounded-lg bg-muted p-1"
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
                  onClick={() => setTab(item)}
                  onKeyDown={(event) => onKeyDown(event, item)}
                  className={`rounded-md py-1.5 text-xs transition-colors ${FOCUS} ${
                    selected
                      ? "bg-card font-semibold text-ink-heading shadow-xs"
                      : "font-medium text-ink-muted hover:text-ink"
                  }`}
                >
                  {item === "outline" ? messages.editorShell.tabOutline : messages.editorShell.tabAdd}
                </button>
              );
            })}
          </div>
        </div>
        <div
          role="tabpanel"
          id={`${baseId}-panel-outline`}
          aria-labelledby={`${baseId}-tab-outline`}
          hidden={tab !== "outline"}
          className="min-h-0 flex-1 overflow-y-auto"
        >
          {outline}
        </div>
        <div
          role="tabpanel"
          id={`${baseId}-panel-add`}
          aria-labelledby={`${baseId}-tab-add`}
          hidden={tab !== "add"}
          className="min-h-0 flex-1 overflow-y-auto"
        >
          {add}
        </div>
      </div>
    </aside>
  );
}
