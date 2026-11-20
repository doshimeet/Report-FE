import { House, LayoutDashboard, type LucideIcon } from "lucide-react";

import { messages } from "@/atlas/platform/messages";

// Sidebar sections. PROPOSED. Only the two routes that exist are listed: "Reports" and "Sources"
// from the design mockup have no page yet, so they are left out rather than linked to nothing.
export type NavItem = {
  id: string;
  href: string;
  label: string;
  icon: LucideIcon;
};

export const navItems: NavItem[] = [
  { id: "home", href: "/", label: messages.shell.navHome, icon: House },
  { id: "editor", href: "/canvas", label: messages.shell.navEditor, icon: LayoutDashboard },
];
