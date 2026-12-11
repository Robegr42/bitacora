const siteMessages = {
  INVALID_INPUT: "Revisa los datos del centro.",
  NOT_FOUND: "No se encontró el centro solicitado.",
  NOT_SELECTABLE: "El centro seleccionado ya no está disponible.",
  DUPLICATE_CODE: "Ya hay un centro con ese código en tu organización.",
  ACTIVE_LOCATIONS:
    "Desactiva las ubicaciones activas antes de desactivar el centro.",
  CONFLICT:
    "El centro cambió mientras lo editabas. Recarga la página antes de guardar.",
} as const;

export class SiteError extends Error {
  constructor(public readonly code: keyof typeof siteMessages) {
    super(siteMessages[code]);
  }
}
