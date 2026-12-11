const messages = {
  UNAUTHENTICATED: "Tu sesión ha vencido. Inicia sesión de nuevo.",
  FORBIDDEN: "No tienes permiso para realizar esta acción.",
} as const;

export class AccessError extends Error {
  constructor(public readonly code: keyof typeof messages) {
    super(messages[code]);
  }
}
