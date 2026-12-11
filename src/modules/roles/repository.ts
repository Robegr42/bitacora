import type { Prisma } from "../../generated/prisma/client";
import type { z } from "zod";
import type { roleListSchema } from "./schemas";

const permissionSelection = {
  id: true,
  code: true,
  description: true,
} as const;
const roleSelection = {
  id: true,
  code: true,
  name: true,
  description: true,
  isSystem: true,
  permissions: {
    orderBy: { permission: { code: "asc" } },
    select: { permission: { select: permissionSelection } },
  },
} as const satisfies Prisma.RoleSelect;

export type RoleWithPermissions = Prisma.RoleGetPayload<{
  select: typeof roleSelection;
}>;

export function rolesRepository(
  tx: Prisma.TransactionClient,
  organizationId: string,
) {
  return {
    async list({ roleQuery, rolePage }: z.output<typeof roleListSchema>) {
      const pageSize = 12;
      const where = {
        organizationId,
        name: roleQuery
          ? { contains: roleQuery, mode: "insensitive" }
          : undefined,
      } satisfies Prisma.RoleWhereInput;
      const [roles, total] = await Promise.all([
        tx.role.findMany({
          where,
          select: roleSelection,
          orderBy: [{ isSystem: "desc" }, { name: "asc" }, { id: "asc" }],
          skip: (rolePage - 1) * pageSize,
          take: pageSize,
        }),
        tx.role.count({ where }),
      ]);
      return {
        roles,
        pagination: {
          query: roleQuery,
          page: rolePage,
          totalPages: Math.ceil(total / pageSize),
        },
      };
    },
    role: (id: string) =>
      tx.role.findUnique({
        where: { organizationId_id: { organizationId, id } },
        select: roleSelection,
      }),
    user: (id: string) =>
      tx.user.findUnique({
        where: { organizationId_id: { organizationId, id } },
        select: { roles: { select: { roleId: true } } },
      }),
    permissions: () =>
      tx.permission.findMany({
        orderBy: { code: "asc" },
        select: permissionSelection,
      }),
  };
}
