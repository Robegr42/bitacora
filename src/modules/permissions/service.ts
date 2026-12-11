import type { Organization, Prisma } from "../../generated/prisma/client";
import { activeSessionWhere, principalSchema } from "../auth/session-claims";
import type { PermissionCode } from "./catalog";
import { AccessError } from "./errors";

export type AccessContext = {
  userId: string;
  organizationId: string;
  organization: Pick<Organization, "name" | "code">;
  permissions: readonly string[];
};

export function can(
  context: Pick<AccessContext, "permissions"> | null,
  permission: PermissionCode,
): boolean {
  return context?.permissions.includes(permission) ?? false;
}
export function assertPermission(
  context: AccessContext,
  permission: PermissionCode,
): void {
  if (!can(context, permission)) throw new AccessError("FORBIDDEN");
}

export async function authorize(
  database: Prisma.TransactionClient,
  principal: unknown,
  ...permissions: [PermissionCode, ...PermissionCode[]]
): Promise<AccessContext> {
  const context = await resolveAccess(database, principal);
  for (const permission of permissions) assertPermission(context, permission);
  return context;
}

export async function resolveAccess(
  database: Prisma.TransactionClient,
  input: unknown,
): Promise<AccessContext> {
  const parsed = principalSchema.safeParse(input);
  if (!parsed.success) throw new AccessError("UNAUTHENTICATED");
  const session = await database.authSession.findFirst({
    where: activeSessionWhere(parsed.data),
    select: {
      user: {
        select: {
          id: true,
          organizationId: true,
          organization: { select: { name: true, code: true } },
          roles: {
            select: {
              organizationId: true,
              role: {
                select: {
                  organizationId: true,
                  permissions: {
                    select: { permission: { select: { code: true } } },
                  },
                },
              },
            },
          },
        },
      },
    },
  });
  if (!session) throw new AccessError("UNAUTHENTICATED");
  const user = session.user;
  const permissions = new Set<string>();
  for (const assignment of user.roles) {
    if (
      assignment.organizationId !== user.organizationId ||
      assignment.role.organizationId !== user.organizationId
    )
      continue;
    for (const permission of assignment.role.permissions)
      permissions.add(permission.permission.code);
  }
  return {
    userId: user.id,
    organizationId: user.organizationId,
    organization: user.organization,
    permissions: [...permissions],
  };
}
