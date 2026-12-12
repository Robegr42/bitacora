import { z } from "zod";
export const supplierStatusSchema = z.enum(["ACTIVE", "INACTIVE"]);
const optionalText = (max: number) => z.string().trim().max(max).optional();
export const createSupplierSchema = z.strictObject({
  name: z.string().trim().min(1, "Introduce el nombre del proveedor.").max(160),
  taxId: optionalText(64),
  email: z
    .string()
    .trim()
    .max(254)
    .pipe(z.union([z.email(), z.literal("")]))
    .optional(),
  phone: optionalText(40),
  address: optionalText(500),
});
export const updateSupplierSchema = createSupplierSchema.extend({
  id: z.uuid(),
  status: supplierStatusSchema,
  version: z.number().int().nonnegative(),
});
export const supplierListSchema = z.strictObject({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  q: z.string().trim().max(160).default(""),
  status: z.enum(["ALL", "ACTIVE", "INACTIVE"]).default("ALL"),
});
export const supplierSearchSchema = supplierListSchema.pick({
  page: true,
  q: true,
});
export const supplierFields = [
  { name: "name", label: "Nombre", required: true, maxLength: 160 },
  {
    name: "taxId",
    label: "Identificación fiscal",
    required: false,
    maxLength: 64,
  },
  {
    name: "email",
    label: "Correo electrónico",
    required: false,
    maxLength: 254,
  },
  { name: "phone", label: "Teléfono", required: false, maxLength: 40 },
  { name: "address", label: "Dirección", required: false, maxLength: 500 },
] as const;
