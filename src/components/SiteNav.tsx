"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { LayoutDashboard, Search, SlidersHorizontal, Trash2, Users, type LucideIcon } from "lucide-react";

type Item = { href: string; label: string; exact?: boolean; icon?: LucideIcon };

const LANDING: Item[] = [
  { href: "/#how", label: "How It Works" },
  { href: "/#search", label: "Search" },
  { href: "/#trash", label: "What to Trash" },
  { href: "/#policy", label: "Policy" },
];
// Runs live under Overview.
const APP: Item[] = [
  { href: "/app", label: "Overview", exact: true, icon: LayoutDashboard },
  { href: "/app/search", label: "Search", icon: Search },
  { href: "/app/trash", label: "What to Trash", icon: Trash2 },
  { href: "/app/senders", label: "Senders", icon: Users },
  { href: "/app/policy", label: "Policy", icon: SlidersHorizontal },
];

const inApp = (pathname: string) => pathname === "/app" || pathname.startsWith("/app/");

function current(item: Item, pathname: string): boolean {
  if (!item.href.startsWith("/app")) return false;
  return item.exact ? pathname === item.href || pathname.startsWith("/app/runs") : pathname.startsWith(item.href);
}

/**
 * The header's links: the landing's sections outside the app, the dashboard's pages inside it. From the lg breakpoint
 * they sit in the bar; below it the dashboard's pages get a second row that scrolls sideways, and the landing's
 * sections are left to the page.
 */
export function SiteNav({ row = false }: { row?: boolean }) {
  const pathname = usePathname();
  const app = inApp(pathname);
  if (row && !app) return null;
  const items = app ? APP : LANDING;
  return (
    <nav aria-label={app ? "Dashboard" : "Sections"} className={row ? "column flex gap-1 overflow-x-auto pb-2 lg:hidden" : "hidden items-center gap-1 lg:flex"}>
      {items.map((item) => (
        <Link key={item.href} href={item.href} aria-current={current(item, pathname) ? "page" : undefined} className="tab shrink-0">{item.icon ? <item.icon size={16} aria-hidden="true" /> : null}{item.label}</Link>
      ))}
    </nav>
  );
}

/** Renders its children everywhere except inside the dashboard, where the header keeps only what the app needs. */
export function OutsideApp({ children }: { children: ReactNode }) {
  return inApp(usePathname()) ? null : <>{children}</>;
}

/** Renders its children only inside the dashboard: outside it, a signed-in header holds the way back in instead. */
export function InsideApp({ children }: { children: ReactNode }) {
  return inApp(usePathname()) ? <>{children}</> : null;
}
