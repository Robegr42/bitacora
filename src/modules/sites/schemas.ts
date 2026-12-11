import { z } from "zod";

export const siteStatusSchema = z.enum(["ACTIVE", "INACTIVE"]);

export const createSiteSchema = z.strictObject({
  name: z.string().trim().min(1, "Introduce el nombre del centro.").max(120),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(
      /^[A-Z0-9][A-Z0-9_-]{0,31}$/,
      "Usa hasta 32 letras, números, guiones o guiones bajos. Empieza con una letra o un número.",
    ),
  address: z.string().trim().max(300).optional(),
});

export const updateSiteSchema = createSiteSchema.extend({
  id: z.uuid(),
  version: z.number().int().nonnegative(),
  status: siteStatusSchema,
});

export const siteListSchema = z.strictObject({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  q: z.string().trim().max(120).default(""),
  status: z.enum(["ALL", "ACTIVE", "INACTIVE"]).default("ALL"),
});
