import { z } from "zod";

export const categoryStatusSchema = z.enum(["ACTIVE", "INACTIVE"]);
const page = z.coerce.number().int().min(1).max(100000).default(1);
const q = z.string().trim().max(120).default("");

export const createCategorySchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(1, "Introduce el nombre de la categoría.")
    .max(120),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(
      /^[A-Z0-9][A-Z0-9_-]{0,31}$/,
      "Usa hasta 32 letras, números, guiones o guiones bajos. Empieza con una letra o un número.",
    ),
  description: z.string().trim().max(500).optional(),
  parentId: z.uuid().nullable(),
});

export const updateCategorySchema = createCategorySchema.extend({
  id: z.uuid(),
  status: categoryStatusSchema,
  version: z.number().int().nonnegative(),
});

export const categoryListSchema = z.strictObject({
  page,
  q,
  status: z.enum(["ALL", "ACTIVE", "INACTIVE"]).default("ALL"),
});

export const categoryParentSearchSchema = z.strictObject({
  page,
  q,
  categoryId: z.uuid().optional(),
  status: categoryStatusSchema.default("ACTIVE"),
});
