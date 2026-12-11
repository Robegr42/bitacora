const messages = {
  INVALID_INPUT: "Revisa los datos de la ubicación.",
  NOT_FOUND: "No se encontró la ubicación solicitada.",
  SITE_NOT_FOUND: "No se encontró el centro seleccionado.",
  INACTIVE_SITE: "Activa el centro antes de guardar una ubicación activa.",
  INVALID_PARENT: "El padre debe ser una ubicación del mismo centro.",
  INACTIVE_PARENT:
    "Activa las ubicaciones superiores antes de guardar esta ubicación como activa.",
  CYCLE:
    "La ubicación no puede quedar debajo de sí misma ni de una de sus ubicaciones subordinadas.",
  ACTIVE_CHILDREN:
    "Desactiva las ubicaciones subordinadas antes de desactivar esta ubicación.",
  DUPLICATE_CODE: "Ya hay una ubicación con ese código en el centro.",
  CONFLICT:
    "La ubicación cambió mientras la editabas. Recarga la página antes de guardar.",
} as const;

export class LocationError extends Error {
  constructor(public readonly code: keyof typeof messages) {
    super(messages[code]);
  }
}
