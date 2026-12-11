"use client";

import { usePathname } from "next/navigation";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

export function AppBreadcrumbs() {
  const pathname = usePathname();
  const labels: Record<string, string> = {
    "/users": "Usuarios",
    "/users/new": "Crear usuario",
    "/roles": "Roles",
    "/sites": "Centros",
    "/sites/new": "Crear centro",
    "/locations": "Ubicaciones",
    "/locations/new": "Crear ubicación",
  };
  let label = labels[pathname] ?? "Dashboard";
  if (pathname.startsWith("/users/") && pathname !== "/users/new")
    label = "Detalle de usuario";
  if (pathname.startsWith("/sites/") && pathname !== "/sites/new")
    label = "Detalle de centro";
  if (pathname.startsWith("/locations/") && pathname !== "/locations/new")
    label = "Detalle de ubicación";
  return (
    <Breadcrumb aria-label="Ruta de navegación">
      <BreadcrumbList>
        <BreadcrumbItem>
          <span>Inicio</span>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbPage>{label}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
}
