import { FileText, House, LayoutDashboard, ListChecks, MessagesSquare, type LucideIcon } from "lucide-react";

import { messages } from "@/development-dataworkbench/platform/messages";
import { ROUTES } from "@/development-dataworkbench/platform/routes";

// The sidebar's sections (owner request 2026-12-14: a sidebar layout, after the Workdela screenshot).
// Only routes that exist are listed.
export type NavItem = {
  id: string;
  href: string;
  label: string;
  icon: LucideIcon;
  /** Hidden until the person is signed in. */
  requiresSignIn?: boolean;
  /** Other paths that mark this item as the current one. */
  alsoCurrent?: string[];
};

export const navItems: NavItem[] = [
  { id: "home", href: ROUTES.home, label: messages.shell.navHome, icon: House },
  { id: "reports", href: ROUTES.reports, label: messages.shell.navReports, icon: FileText, requiresSignIn: true },
  {
    id: "editor",
    href: ROUTES.workspace,
    label: messages.shell.navEditor,
    icon: LayoutDashboard,
    requiresSignIn: true,
    alsoCurrent: [ROUTES.start],
  },
  { id: "guided", href: ROUTES.guided, label: messages.shell.navGuided, icon: ListChecks, requiresSignIn: true },
  { id: "chat", href: ROUTES.chat, label: messages.shell.navChat, icon: MessagesSquare, requiresSignIn: true },
];

export function isCurrent(item: NavItem, path: string): boolean {
  return path === item.href || (item.alsoCurrent ?? []).includes(path);
}
