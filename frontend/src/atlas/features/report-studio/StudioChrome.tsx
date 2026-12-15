import type { ComponentProps, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/router";
import type { MouseEvent } from "react";

import { UserAvatar } from "@/atlas/features/auth/UserAvatar";
import { messages } from "@/atlas/platform/messages";
import { ROUTES } from "@/atlas/platform/routes";

import styles from "./studio.module.css";

const navigation = [
  { title: "Home", href: ROUTES.home }, { title: "New report", href: ROUTES.guided },
  { title: "Canvas", href: ROUTES.workspace }, { title: "My reports", href: ROUTES.reports },
];

export function StudioBrand({ children, beforeNavigate }: { children?: ReactNode; beforeNavigate?: () => Promise<boolean> }) {
  const router = useRouter();
  const guard = (event: MouseEvent<HTMLAnchorElement>, href: string) => {
    if (!beforeNavigate || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    void beforeNavigate().then((saved) => { if (saved) void router.push(href); });
  };
  return (
    <header className={styles.brandBar}>
      <a className={styles.skip} href="#main">Skip to content</a>
      <Link href={ROUTES.home} onClick={(event) => guard(event, ROUTES.home)} className={styles.brand} aria-label="World Bank Group home">
        {/* The approved logo is already available as a local vector asset. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/world-bank-group-white.svg" width={124} height={24} alt="World Bank Group" />
      </Link>
      <span className={styles.product}>{messages.app.name}</span>
      <nav className={styles.studioNav} aria-label="Main navigation">
        {navigation.map(({ title, href }) => <Link key={href} href={href} onClick={(event) => guard(event, href)}
          aria-current={router.pathname === href ? "page" : undefined}>{title}</Link>)}
      </nav>
      <div className={styles.brandActions}>{children}<UserAvatar /></div>
    </header>
  );
}

export function StudioButton({ icon: Icon, primary, children, className, ...props }: ComponentProps<"button"> & {
  icon?: LucideIcon; primary?: boolean;
}) {
  return <button type="button" {...props} className={[styles.button, primary && styles.primary, className].filter(Boolean).join(" ")}>
    {Icon && <Icon size={15} aria-hidden />}{children}
  </button>;
}

export function IconButton({ icon: Icon, label, className, ...props }: ComponentProps<"button"> & {
  icon: LucideIcon; label: string;
}) {
  return <button type="button" {...props} className={[styles.iconButton, className].filter(Boolean).join(" ")}
    aria-label={label} title={label}><Icon size={16} aria-hidden /></button>;
}
