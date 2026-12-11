import { z } from "zod";
import { emailSchema } from "../../auth/schemas/login";

export const createUserSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    email: emailSchema,
  })
  .strict();
export const updateUserSchema = createUserSchema
  .extend({ id: z.uuid(), version: z.number().int().nonnegative() })
  .strict();
export const userStatusSchema = z
  .object({
    id: z.uuid(),
    version: z.number().int().nonnegative(),
    status: z.enum(["ACTIVE", "INACTIVE"]),
  })
  .strict();
export const userListSchema = z
  .object({
    page: z.coerce.number().int().min(1).max(100000).default(1),
    q: z.string().trim().max(120).default(""),
    status: z.enum(["ALL", "ACTIVE", "INACTIVE"]).default("ALL"),
  })
  .strict();
