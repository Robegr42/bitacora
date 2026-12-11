import { z } from "zod";

export const roleListSchema = z.strictObject({
  roleQuery: z.string().trim().max(80).default(""),
  rolePage: z.coerce.number().int().min(1).max(10000).default(1),
});
export type RoleListInput = z.input<typeof roleListSchema>;

export const createRoleSchema = z.strictObject({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(300),
});

export const rolePermissionSchema = z.strictObject({
  roleId: z.uuid(),
  permissionId: z.uuid(),
  assigned: z.boolean(),
});

export const userRoleSchema = z.strictObject({
  roleId: z.uuid(),
  userId: z.uuid(),
  assigned: z.boolean(),
});
