import type { PrismaClient } from "../src/generated/prisma/client";
import { seedSystemRoles } from "./role-seed";
import { lockOrganizationAccess } from "../src/modules/permissions/organization-access";

// Administrative setup only. Never expose role assignment as a public action.
export async function grantUsersAdministrator(
  database: PrismaClient,
  userId: string,
) {
  return database.$transaction(async (tx) => {
    const user = await tx.user.findFirstOrThrow({
      where: {
        id: userId,
        status: "ACTIVE",
        organization: { status: "ACTIVE" },
      },
    });
    await lockOrganizationAccess(tx, user.organizationId);
    await seedSystemRoles(tx, user.organizationId, ["ADMIN"]);
    const role = await tx.role.findUniqueOrThrow({
      where: {
        organizationId_code: {
          organizationId: user.organizationId,
          code: "ADMIN",
        },
      },
    });
    await tx.userRole.upsert({
      where: { userId_roleId: { userId, roleId: role.id } },
      update: {},
      create: { organizationId: user.organizationId, userId, roleId: role.id },
    });
    return role;
  });
}
