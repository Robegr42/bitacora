const messages = {
  INVALID_INPUT: "Revisa los datos del borrador.",
  INVALID_CATEGORY:
    "La categoría no está disponible o tiene una categoría superior inactiva. Vuelve a seleccionarla.",
  INVALID_LOCATION:
    "La ubicación, su centro o una ubicación superior no están disponibles. Vuelve a seleccionarla.",
  INVALID_PERSON:
    "La persona responsable ya no está disponible. Vuelve a seleccionarla.",
  INVALID_SUPPLIER:
    "El proveedor ya no está disponible. Vuelve a seleccionarlo.",
  CONFLICT:
    "No se pudo completar el guardado. Comprueba el resultado antes de volver a enviarlo.",
} as const;
export class AssetError extends Error {
  constructor(public readonly code: keyof typeof messages) {
    super(messages[code]);
  }
}
