export const permissionDescriptions = {
  "asset.view": "Consultar activos",
  "asset.create": "Crear activos",
  "asset.edit": "Editar activos",
  "asset.transfer": "Trasladar activos",
  "asset.dispose": "Dar de baja activos",
  "operation.view": "Consultar operaciones",
  "operation.create": "Crear operaciones",
  "operation.submit": "Enviar operaciones",
  "operation.cancel": "Cancelar operaciones",
  "operation.approve": "Aprobar operaciones",
  "inventory.view": "Consultar inventarios",
  "inventory.create": "Crear inventarios",
  "inventory.scan": "Registrar escaneos de inventario",
  "inventory.close": "Cerrar inventarios",
  "dashboard.view": "Consultar el panel",
  "report.view": "Consultar reportes",
  "report.export": "Exportar reportes",
  "audit.view": "Consultar auditoría",
  "user.view": "Consultar usuarios de la organización",
  "user.manage": "Gestionar usuarios de la organización",
  "role.view": "Consultar roles y permisos",
  "role.manage": "Definir y asignar roles",
  "location.view": "Consultar ubicaciones",
  "location.manage": "Gestionar ubicaciones",
  "supplier.view": "Consultar proveedores",
  "supplier.manage": "Gestionar proveedores",
  "person.view": "Consultar personas",
  "person.manage": "Gestionar personas",
  "category.view": "Consultar categorías de activos",
  "category.manage": "Gestionar categorías de activos",
  "settings.manage": "Gestionar configuración",
} as const;

export type PermissionCode = keyof typeof permissionDescriptions;

const readInventory = [
  "dashboard.view",
  "asset.view",
  "location.view",
] as const;
const reporting = ["report.view", "report.export"] as const;

export const systemRoles = {
  ADMIN: {
    name: "Administrador",
    description: "Administra la organización y su acceso.",
    permissions: Object.keys(permissionDescriptions) as PermissionCode[],
  },
  ASSET_MANAGER: {
    name: "Gestor de activos",
    description: "Gestiona activos, ubicaciones y operaciones de inventario.",
    permissions: [
      ...readInventory,
      "asset.create",
      "asset.edit",
      "asset.transfer",
      "asset.dispose",
      "operation.view",
      "operation.create",
      "operation.submit",
      "operation.cancel",
      "inventory.view",
      "inventory.create",
      "inventory.scan",
      "inventory.close",
      "location.manage",
      "report.view",
    ],
  },
  APPROVER: {
    name: "Aprobador",
    description: "Consulta y aprueba operaciones.",
    permissions: [...readInventory, "operation.view", "operation.approve"],
  },
  AUDITOR: {
    name: "Auditor",
    description: "Consulta operaciones, inventarios, auditoría y reportes.",
    permissions: [
      ...readInventory,
      ...reporting,
      "operation.view",
      "inventory.view",
      "audit.view",
    ],
  },
  VIEWER: {
    name: "Consulta",
    description: "Consulta activos, ubicaciones y operaciones.",
    permissions: [...readInventory, "operation.view"],
  },
} as const satisfies Record<
  string,
  {
    name: string;
    description: string;
    permissions: readonly PermissionCode[];
  }
>;
