"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { IconHistory, IconInfo, IconLink2, IconCode, IconSettings } from "./icons";

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
};

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Clean", icon: IconLink2 },
  { href: "/history", label: "History", icon: IconHistory },
  { href: "/api-docs", label: "API", icon: IconCode },
  { href: "/info", label: "Info", icon: IconInfo },
  { href: "/settings", label: "Settings", icon: IconSettings }
];

export function Navigation() {
  const pathname = usePathname();

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 border-r border-[var(--border)] bg-[var(--bg-main)] lg:block">
        <div className="flex h-full flex-col p-6">
          <Link href="/" className="kicker mb-8 text-[var(--text)]">
            Safelink
          </Link>
          <nav className="space-y-1">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const isActive = pathname === href;
              return (
                <Link
                  key={href}
                  href={href as "/"}
                  className={clsx(
                    "flex items-center gap-3 border px-3 py-2 text-[11px] uppercase tracking-[2px] transition-colors",
                    isActive
                      ? "border-[rgba(59,130,246,0.28)] bg-[rgba(59,130,246,0.07)] text-[var(--accent)]"
                      : "border-transparent text-[rgba(241,245,249,0.6)] hover:border-[var(--border)] hover:text-[var(--text)]"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </Link>
              );
            })}
          </nav>
        </div>
      </aside>

      <nav className="bottom-nav fixed inset-x-0 bottom-0 z-50 border-t border-[var(--border)] bg-[var(--bg-main)] lg:hidden">
        <div className="flex items-center justify-around px-4 py-3">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const isActive = pathname === href;
            return (
              <Link
                key={href}
                href={href as "/"}
                className={clsx(
                  "flex flex-col items-center gap-1 text-[10px] uppercase tracking-[1px] transition-colors",
                  isActive ? "text-[var(--accent)]" : "text-[rgba(241,245,249,0.55)]"
                )}
              >
                <Icon className="h-5 w-5" />
                {label}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
