const messages = {
  INVALID_INPUT: "Revisa los datos de la persona.",
  NOT_FOUND: "No se encontró la persona solicitada.",
  INACTIVE: "La persona ya no está activa. Busca otra persona.",
  CONFLICT:
    "La persona cambió mientras la editabas. Recarga la página antes de guardar.",
} as const;
export class PersonError extends Error {
  constructor(public readonly code: keyof typeof messages) {
    super(messages[code]);
  }
}
