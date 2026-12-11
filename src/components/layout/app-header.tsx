import { AppBreadcrumbs } from "./app-breadcrumbs";
import { AppSidebar } from "./app-sidebar";
import { MobileNavigation } from "./mobile-navigation";
import { LogoutButton } from "@/modules/auth/components/logout-button";

export function AppHeader({
  organizationName,
  permissions,
}: {
  organizationName: string;
  permissions: readonly string[];
}) {
  return (
    <header className="flex min-h-20 shrink-0 flex-wrap items-center justify-between gap-3 border-b bg-background px-5 py-4 sm:px-8">
      <div className="flex min-w-0 max-w-full items-center gap-4">
        <MobileNavigation>
          <AppSidebar permissions={permissions} />
        </MobileNavigation>
        <div className="min-w-0">
          <p
            className="truncate text-sm font-semibold"
            title={organizationName}
          >
            <span className="sr-only">Organización activa </span>
            {organizationName}
          </p>
          <AppBreadcrumbs />
        </div>
      </div>
      <LogoutButton />
    </header>
  );
}
