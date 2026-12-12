import type { PermissionCode } from "@/modules/permissions/catalog";

type NavigationItem = {
  label: string;
  href?:
    | "/dashboard"
    | "/users"
    | "/roles"
    | "/sites"
    | "/locations"
    | "/categories"
    | "/people"
    | "/suppliers"
    | "/assets/new";
  permission?: PermissionCode;
};
type NavigationGroup = { label: string; items: readonly NavigationItem[] };

export const navigation: readonly NavigationGroup[] = [
  { label: "General", items: [{ label: "Dashboard", href: "/dashboard" }] },
  {
    label: "Inventario",
    items: [
      { label: "Activos" },
      {
        label: "Crear activo",
        href: "/assets/new",
        permission: "asset.create",
      },
      { label: "Categorías", href: "/categories", permission: "category.view" },
      { label: "Centros", href: "/sites", permission: "location.view" },
      { label: "Ubicaciones", href: "/locations", permission: "location.view" },
      { label: "Personas", href: "/people", permission: "person.view" },
      { label: "Proveedores", href: "/suppliers", permission: "supplier.view" },
    ],
  },
  {
    label: "Operaciones",
    items: [
      { label: "Todas" },
      { label: "Altas" },
      { label: "Traslados" },
      { label: "Bajas" },
    ],
  },
  {
    label: "Aprobaciones",
    items: [{ label: "Pendientes" }, { label: "Historial" }],
  },
  {
    label: "Gestión",
    items: [{ label: "Inventario físico" }, { label: "Reportes" }],
  },
  {
    label: "Administración",
    items: [
      { label: "Usuarios", href: "/users", permission: "user.view" },
      { label: "Roles", href: "/roles", permission: "role.view" },
      { label: "Workflows" },
      { label: "Etiquetas" },
      { label: "Auditoría" },
      { label: "Configuración" },
    ],
  },
];
