import { FileText, LayoutDashboard, ListChecks, type LucideIcon } from "lucide-react";

import { messages } from "@/development-dataworkbench/platform/messages";
import { ROUTES } from "@/development-dataworkbench/platform/routes";

// The top bar's links, all for signed-in people (owner request 2026-12-15: they were in a sidebar).
// The logo is the way home. Only routes that exist are listed.
export type NavItem = {
  id: string;
  href: string;
  label: string;
  icon: LucideIcon;
};

export const navItems: NavItem[] = [
  { id: "reports", href: ROUTES.reports, label: messages.shell.navReports, icon: FileText },
  { id: "guided", href: ROUTES.guided, label: messages.shell.navGuided, icon: ListChecks },
  // Workspace opens the chat, where a report starts; from the chat it opens the canvas (see TopNav).
  { id: "workspace", href: ROUTES.chat, label: messages.shell.navEditor, icon: LayoutDashboard },
];
