import { FileText, House, LayoutDashboard, type LucideIcon } from "lucide-react";

import { messages } from "@/atlas/platform/messages";

// Sidebar sections. PROPOSED. Only routes that exist are listed: "Sources" from the design mockup
// has no page yet, so it is left out rather than linked to nothing.
export type NavItem = {
  id: string;
  href: string;
  label: string;
  icon: LucideIcon;
  /** Hidden until the person is signed in. */
  requiresSignIn?: boolean;
};

export const navItems: NavItem[] = [
  { id: "home", href: "/", label: messages.shell.navHome, icon: House },
  { id: "editor", href: "/canvas", label: messages.shell.navEditor, icon: LayoutDashboard, requiresSignIn: true },
  { id: "reports", href: "/reports", label: messages.shell.navReports, icon: FileText, requiresSignIn: true },
];
