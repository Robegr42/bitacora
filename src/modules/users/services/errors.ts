export const userErrors = {
  NOT_FOUND: "No se encontró el usuario solicitado.",
  INVALID_INPUT: "Revisa los datos del formulario.",
  CONFLICT:
    "El usuario cambió desde que abriste la pantalla. Recarga e inténtalo de nuevo.",
  SELF_DEACTIVATION: "No puedes desactivar tu propia cuenta.",
  LAST_ADMIN:
    "Debe quedar al menos una cuenta activa con permiso de gestión de usuarios.",
  LAST_ROLE_MANAGER:
    "Debe quedar al menos una cuenta activa con permiso de gestión de roles.",
  ROLE_CONFLICT:
    "Los permisos cambiaron mientras guardabas. Vuelve a intentarlo.",
  SAVE_FAILED:
    "No se pudo guardar el usuario con esos datos. Revisa el correo e inténtalo de nuevo.",
} as const;

export class UserManagementError extends Error {
  constructor(public readonly code: keyof typeof userErrors) {
    super(userErrors[code]);
  }
}
