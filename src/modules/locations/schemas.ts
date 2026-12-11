import { z } from "zod";

const locationTypeSchema = z.enum([
  "SITE",
  "BUILDING",
  "FLOOR",
  "DEPARTMENT",
  "ROOM",
  "OFFICE",
  "WAREHOUSE",
  "AREA",
  "OTHER",
]);

export const locationTypeLabels = {
  SITE: "Centro",
  BUILDING: "Edificio",
  FLOOR: "Piso",
  DEPARTMENT: "Departamento",
  ROOM: "Sala",
  OFFICE: "Oficina",
  WAREHOUSE: "Almacén",
  AREA: "Área",
  OTHER: "Otro",
} satisfies Record<z.infer<typeof locationTypeSchema>, string>;

export const locationStatusSchema = z.enum(["ACTIVE", "INACTIVE"]);

export const locationFieldsSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(1, "Introduce el nombre de la ubicación.")
    .max(120),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(
      /^[A-Z0-9][A-Z0-9_-]{0,31}$/,
      "Usa hasta 32 letras, números, guiones o guiones bajos. Empieza con una letra o un número.",
    ),
  type: locationTypeSchema,
  parentId: z.uuid().nullable(),
});

export const createLocationSchema = locationFieldsSchema.extend({
  siteId: z.uuid(),
});

export const updateLocationSchema = locationFieldsSchema.extend({
  id: z.uuid(),
  version: z.number().int().nonnegative(),
  status: locationStatusSchema,
});

const searchFields = {
  page: z.coerce.number().int().min(1).max(100000).default(1),
  q: z.string().trim().max(120).default(""),
};

export const locationListSchema = z.strictObject({
  ...searchFields,
  siteId: z.uuid().optional(),
  status: z.enum(["ALL", "ACTIVE", "INACTIVE"]).default("ALL"),
});

export const parentSearchSchema = z.strictObject({
  ...searchFields,
  siteId: z.uuid(),
  locationId: z.uuid().optional(),
});

export const locationBranchSchema = z.strictObject({
  siteId: z.uuid(),
  parentId: z.uuid().nullable(),
  page: searchFields.page,
  mode: z.enum(["browse", "select"]),
  locationId: z.uuid().optional(),
});
