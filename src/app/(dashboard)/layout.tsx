import type { ReactNode } from "react";
import { AppHeader } from "@/components/layout/app-header";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { requireAccess } from "@/auth/access";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  const context = await requireAccess();
  return (
    <div className="flex min-h-svh bg-muted/40">
      <a
        href="#contenido"
        className="fixed top-3 left-3 z-50 -translate-y-24 rounded-md bg-background px-4 py-3 text-sm font-medium shadow-lg focus:translate-y-0"
      >
        Saltar al contenido
      </a>
      <aside
        aria-label="Panel lateral"
        className="sticky top-0 hidden h-svh w-64 shrink-0 lg:block"
      >
        <AppSidebar permissions={context.permissions} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader
          organizationName={context.organization.name}
          permissions={context.permissions}
        />
        <main
          id="contenido"
          tabIndex={-1}
          className="mx-auto w-full max-w-7xl flex-1 px-5 py-8 outline-none sm:px-8 sm:py-10 lg:px-10"
        >
          {children}
        </main>
        <footer className="px-5 pb-6 text-xs text-muted-foreground sm:px-8 lg:px-10">
          Bitácora · Gestión y trazabilidad de activos fijos
        </footer>
      </div>
    </div>
  );
}
