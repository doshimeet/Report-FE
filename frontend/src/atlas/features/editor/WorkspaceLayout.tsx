import type { ReactNode } from "react";

import { WorkspaceSidebar, type SidebarTools, type SidebarView } from "@/atlas/features/chat/WorkspaceSidebar";
import { messages } from "@/atlas/platform/messages";
import { useViewStore } from "@/atlas/state/view-store";

// Presentational (R-27). The workspace: the left sidebar and the canvas editor, and nothing else
// (owner request 2026-12-10: no In depth sections, such as Our results, linked to the workspace).
// The canvas fills the rest of the window.
export function WorkspaceLayout({
  builder,
  tools,
  sidebarView,
  onSidebarView,
  onGuided,
}: {
  builder: ReactNode;
  /** Widgets, Templates and Layouts, shown in the left sidebar. */
  tools: SidebarTools;
  sidebarView: SidebarView;
  onSidebarView: (view: SidebarView) => void;
  onGuided: () => void;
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
    </div>
  );
}
