const messages = {
  INVALID_INPUT: "Revisa los datos de la categoría.",
  NOT_FOUND: "No se encontró la categoría solicitada.",
  DUPLICATE_CODE: "Ya hay una categoría con ese código en tu organización.",
  INVALID_PARENT: "La categoría superior no está disponible.",
  CYCLE:
    "Una categoría no puede quedar debajo de sí misma ni de una subcategoría.",
  INACTIVE_PARENT:
    "Activa las categorías superiores antes de activar esta categoría.",
  ACTIVE_CHILDREN: "Desactiva primero las subcategorías activas.",
  CONFLICT:
    "La categoría cambió mientras la editabas. Recarga la página antes de guardar.",
} as const;

export class CategoryError extends Error {
  constructor(public readonly code: keyof typeof messages) {
    super(messages[code]);
  }
}
