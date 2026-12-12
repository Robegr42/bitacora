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
    "/assets/new": "Crear activo",
    "/users": "Usuarios",
    "/users/new": "Crear usuario",
    "/roles": "Roles",
    "/sites": "Centros",
    "/sites/new": "Crear centro",
    "/locations": "Ubicaciones",
    "/locations/new": "Crear ubicación",
    "/suppliers": "Proveedores",
    "/suppliers/new": "Crear proveedor",
    "/people": "Personas",
    "/people/new": "Crear persona",
    "/categories": "Categorías",
    "/categories/new": "Crear categoría",
  };
  let label = labels[pathname] ?? "Dashboard";
  if (pathname.startsWith("/users/") && pathname !== "/users/new")
    label = "Detalle de usuario";
  if (pathname.startsWith("/sites/") && pathname !== "/sites/new")
    label = "Detalle de centro";
  if (pathname.startsWith("/locations/") && pathname !== "/locations/new")
    label = "Detalle de ubicación";
  if (pathname.startsWith("/categories/") && pathname !== "/categories/new")
    label = "Detalle de categoría";
  if (pathname.startsWith("/people/") && pathname !== "/people/new")
    label = "Detalle de persona";
  if (pathname.startsWith("/suppliers/") && pathname !== "/suppliers/new")
    label = "Detalle de proveedor";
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
