import type { Prisma } from "../../generated/prisma/client";
import type { PermissionCode } from "./catalog";
import { AccessError } from "./errors";
import { authorize } from "./service";
import type { Principal } from "../auth/session-claims";

export async function lockOrganizationAccess(
  tx: Prisma.TransactionClient,
  organizationId: string,
) {
  await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended(${organizationId}, 0))`;
}

export async function authorizeOrganizationMutation(
  tx: Prisma.TransactionClient,
  principal: Principal,
  ...permissions: [PermissionCode, ...PermissionCode[]]
) {
  const { organizationId } = await authorize(tx, principal, ...permissions);
  await lockOrganizationAccess(tx, organizationId);
  // READ COMMITTED lets the second check see permission changes committed
  // by the writer that held the organization lock.
  const context = await authorize(tx, principal, ...permissions);
  if (context.organizationId !== organizationId)
    throw new AccessError("FORBIDDEN");
  return context;
}

export async function hasActiveManager(
  tx: Prisma.TransactionClient,
  organizationId: string,
  code: Extract<PermissionCode, "user.manage" | "role.manage">,
  excludeUserId?: string,
) {
  const required =
    code === "role.manage"
      ? [code, "role.view", "user.view"]
      : [code, "user.view"];
  return Boolean(
    await tx.user.findFirst({
      where: {
        id: excludeUserId ? { not: excludeUserId } : undefined,
        organizationId,
        status: "ACTIVE",
        credential: { isNot: null },
        AND: required.map((permissionCode) => ({
          roles: {
            some: {
              organizationId,
              role: {
                permissions: { some: { permission: { code: permissionCode } } },
              },
            },
          },
        })),
      },
      select: { id: true },
    }),
  );
}
