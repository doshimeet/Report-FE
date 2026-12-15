import type { ReactNode } from "react";

import {
  WorkspaceSidebar,
  type SidebarTools,
  type SidebarView,
} from "@/development-dataworkbench/features/chat/WorkspaceSidebar";
import { messages } from "@/development-dataworkbench/platform/messages";
import { useViewStore } from "@/development-dataworkbench/state/view-store";

import { PropertiesSidebar, type SelectionContext } from "./PropertiesSidebar";

// Presentational (R-27). The workspace: the left sidebar, the canvas editor and, while something is
// selected, its properties on the right (reviewer feedback 2026-12-12)
// (owner request 2026-12-10: no In depth sections, such as Our results, linked to the workspace).
// The canvas fills the rest of the window.
export function WorkspaceLayout({
  builder,
  tools,
  sidebarView,
  onSidebarView,
  onGuided,
  context = null,
}: {
  builder: ReactNode;
  /** Widgets, Templates and Layouts, shown in the left sidebar. */
  tools: SidebarTools;
  sidebarView: SidebarView;
  onSidebarView: (view: SidebarView) => void;
  /** Left out after the guided flow, so the sidebar shows no Guided report. */
  onGuided?: () => void;
  /** The selection's properties, shown on the right while something is selected. */
  context?: SelectionContext | null;
}) {
  const collapsed = useViewStore((state) => state.depthMenuCollapsed);
  const toggle = useViewStore((state) => state.toggleDepthMenu);
  return (
    <div className="relative flex min-h-0 flex-1">
      <WorkspaceSidebar
        collapsed={collapsed}
        onToggle={toggle}
        tools={tools}
        view={sidebarView}
        onView={onSidebarView}
        onGuided={onGuided}
      />
      <main
        id="main"
        tabIndex={-1}
        aria-label={messages.depth.sections.reportBuilder.label}
        className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden outline-none"
      >
        {builder}
      </main>
      {context ? <PropertiesSidebar context={context} /> : null}
    </div>
  );
}
