import { useState, type ReactNode } from "react";

import {
  WorkspaceSidebar,
  type SidebarTools,
  type SidebarView,
} from "@/development-dataworkbench/features/chat/WorkspaceSidebar";
import { messages } from "@/development-dataworkbench/platform/messages";
import { CrashGuard } from "@/development-dataworkbench/features/shell/CrashGuard";
import { useViewStore } from "@/development-dataworkbench/state/view-store";

import { PropertiesSidebar, PropertiesTab, type SelectionContext } from "./PropertiesSidebar";

// Presentational (R-27). The workspace: the left sidebar, the canvas editor and, for what is
// selected, a small tab on the right that opens its properties (reviewer feedback 2026-12-12, owner request 2026-12-23)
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
  /** Left out after the guided flow, so an empty chat there does not offer the guided approach. */
  onGuided?: () => void;
  /** The selection's properties, on the right. Null when nothing is selected. */
  context?: SelectionContext | null;
}) {
  const collapsed = useViewStore((state) => state.depthMenuCollapsed);
  const toggle = useViewStore((state) => state.toggleDepthMenu);
  const open = useViewStore((state) => state.propertiesOpen);
  const setOpen = useViewStore((state) => state.setPropertiesOpen);
  // The selection whose properties were closed last: its tab has the focus then (R-21).
  const [closed, setClosed] = useState<string | null>(null);
  return (
    <div className="relative flex min-h-0 flex-1">
      {/* Each part has a guard of its own, so one that cannot be drawn leaves the others at work. */}
      <CrashGuard resetKey={sidebarView}>
        <WorkspaceSidebar
          collapsed={collapsed}
          onToggle={toggle}
          tools={tools}
          view={sidebarView}
          onView={onSidebarView}
          onGuided={onGuided}
        />
      </CrashGuard>
      <main
        id="main"
        tabIndex={-1}
        aria-label={messages.depth.sections.reportBuilder.label}
        className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden outline-none"
      >
        <CrashGuard>{builder}</CrashGuard>
      </main>
      {!context ? null : open && (context.devMode.on || !context.productOnly) ? (
        <CrashGuard resetKey={context.key}>
          <PropertiesSidebar
            context={{
              ...context,
              onClose: () => {
                setClosed(context.key);
                context.onClose();
              },
            }}
          />
        </CrashGuard>
      ) : (
        <PropertiesTab
          key={context.productOnly ? "product" : "selection"}
          title={context.title}
          product={context.productOnly}
          onOpen={() => {
            if (context.productOnly && !context.devMode.on) context.devMode.onToggle();
            setOpen(true);
          }}
          focused={closed === context.key}
        />
      )}
    </div>
  );
}
