"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Boxes, LayoutDashboard } from "lucide-react";
import { navigation } from "@/config/navigation";

export function AppSidebar({
  permissions,
}: {
  permissions: readonly string[];
}) {
  const pathname = usePathname();
  const groups = navigation.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) => !item.permission || permissions.includes(item.permission),
    ),
  }));
  return (
    <div className="flex h-full min-h-0 flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex h-24 shrink-0 items-center gap-3 border-b border-sidebar-border px-6">
        <span className="flex size-10 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground">
          <Boxes className="size-5" aria-hidden="true" />
        </span>
        <div>
          <p className="text-lg font-semibold tracking-tight">Bitácora</p>
          <p className="text-xs text-sidebar-muted">Gestión de activos</p>
        </div>
      </div>
      <nav
        aria-label="Navegación principal"
        className="min-h-0 flex-1 overflow-y-auto px-4 py-5"
      >
        <p className="mb-5 px-2 text-xs leading-5 text-sidebar-muted">
          Las secciones en preparación se indican como próximas.
        </p>
        <ul className="space-y-6">
          {groups.map((group) => (
            <li key={group.label}>
              <p className="mb-2 flex items-center justify-between gap-2 px-2 text-[11px] font-semibold tracking-widest uppercase text-sidebar-muted">
                {group.label}
                {group.items.every((item) => !item.href) && (
                  <span className="text-[10px] font-normal tracking-normal normal-case">
                    Próximamente
                  </span>
                )}
              </p>
              <ul className="space-y-1">
                {group.items.map((item) => (
                  <li key={item.label}>
                    {item.href ? (
                      <Link
                        href={item.href}
                        aria-current={
                          pathname === item.href ||
                          pathname.startsWith(`${item.href}/`)
                            ? "page"
                            : undefined
                        }
                        className={`flex min-h-10 items-center gap-3 rounded-md px-3 text-sm font-medium outline-offset-4 focus-visible:outline-2 focus-visible:outline-sidebar-primary ${pathname === item.href || pathname.startsWith(`${item.href}/`) ? "bg-sidebar-accent text-sidebar-accent-foreground" : "text-sidebar-foreground hover:bg-sidebar-accent"}`}
                      >
                        <LayoutDashboard
                          className="size-4"
                          aria-hidden="true"
                        />
                        {item.label}
                      </Link>
                    ) : (
                      <span className="block px-3 py-1.5 text-sm text-sidebar-muted">
                        {item.label}
                        <span className="sr-only"> (próximamente)</span>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </nav>
      <div className="shrink-0 border-t border-sidebar-border px-6 py-4 text-xs text-sidebar-muted">
        Un lugar para cada activo. Una historia para cada cambio.
      </div>
    </div>
  );
}
