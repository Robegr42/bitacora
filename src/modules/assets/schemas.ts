import { z } from "zod";
const optionalText = (max: number) => z.string().trim().max(max).optional();
const day = z
  .union([
    z.literal(""),
    z.iso
      .date()
      .refine((value) => value >= "0001-01-01", "Introduce una fecha válida."),
  ])
  .optional();
export const createAssetSchema = z
  .strictObject({
    name: z.string().trim().min(1, "Introduce el nombre del activo.").max(160),
    description: optionalText(2000),
    categoryId: z.uuid("Selecciona una categoría."),
    locationId: z.uuid("Selecciona una ubicación."),
    responsiblePersonId: z.uuid().nullable(),
    supplierId: z.uuid().nullable(),
    serialNumber: optionalText(120),
    manufacturer: optionalText(120),
    model: optionalText(120),
    invoiceNumber: optionalText(120),
    purchaseDate: day,
    warrantyUntil: day,
    purchasePrice: z
      .string()
      .trim()
      .regex(
        /^(?:|(?:0|[1-9]\d{0,14})(?:\.\d{1,4})?)$/,
        "Usa un importe positivo con hasta 15 enteros y 4 decimales; separa decimales con punto.",
      )
      .optional(),
    currency: z
      .string()
      .trim()
      .regex(/^(?:|[A-Z]{3})$/, "Usa tres letras mayúsculas para la moneda.")
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (Boolean(data.purchasePrice) !== Boolean(data.currency))
      ctx.addIssue({
        code: "custom",
        path: [data.purchasePrice ? "currency" : "purchasePrice"],
        message: "Introduce el importe y la moneda juntos.",
      });
  });
export const assetCatalogSearchSchema = z.strictObject({
  kind: z.enum(["category", "location"]),
  q: z.string().trim().max(120).default(""),
  page: z.coerce.number().int().min(1).max(100000).default(1),
});
export const assetTextFields = [
  { name: "name", label: "Nombre", required: true, maxLength: 160 },
  {
    name: "description",
    label: "Descripción",
    required: false,
    maxLength: 2000,
  },
  {
    name: "serialNumber",
    label: "Número de serie",
    required: false,
    maxLength: 120,
  },
  {
    name: "manufacturer",
    label: "Fabricante",
    required: false,
    maxLength: 120,
  },
  { name: "model", label: "Modelo", required: false, maxLength: 120 },
  {
    name: "invoiceNumber",
    label: "Número de factura",
    required: false,
    maxLength: 120,
  },
] as const;
