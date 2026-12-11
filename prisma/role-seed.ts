import type { Prisma } from "../src/generated/prisma/client";
import {
  permissionDescriptions,
  systemRoles,
} from "../src/modules/permissions/catalog";

type SystemRoleCode = keyof typeof systemRoles;

export async function seedSystemRoles(
  tx: Prisma.TransactionClient,
  organizationId: string,
  codes: readonly SystemRoleCode[] = Object.keys(
    systemRoles,
  ) as SystemRoleCode[],
) {
  await tx.permission.createMany({
    data: Object.entries(permissionDescriptions).map(([code, description]) => ({
      code,
      description,
    })),
    skipDuplicates: true,
  });
  const catalog = await tx.permission.findMany();
  for (const code of codes) {
    const { permissions, ...data } = systemRoles[code];
    const role = await tx.role.upsert({
      where: { organizationId_code: { organizationId, code } },
      update: {},
      create: { ...data, organizationId, code, isSystem: true },
    });
    if (!role.isSystem)
      throw new Error("Un rol personalizado usa un código reservado.");
    if (role.description === null)
      await tx.role.update({
        where: { id: role.id },
        data: { description: data.description },
      });
    const desired = new Set<string>(permissions);
    await tx.rolePermission.createMany({
      data: catalog
        .filter((permission) => desired.has(permission.code))
        .map((permission) => ({
          roleId: role.id,
          permissionId: permission.id,
        })),
      skipDuplicates: true,
    });
  }
}
