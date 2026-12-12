const messages = {
  INVALID_INPUT: "Revisa los datos del proveedor.",
  NOT_FOUND: "No se encontró el proveedor solicitado.",
  INACTIVE: "El proveedor ya no está activo. Busca otro proveedor.",
  CONFLICT:
    "El proveedor cambió mientras lo editabas. Recarga la página antes de guardar.",
} as const;
export class SupplierError extends Error {
  constructor(public readonly code: keyof typeof messages) {
    super(messages[code]);
  }
}
