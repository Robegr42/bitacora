import "./load-env";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { access } from "node:fs/promises";
import { isolatedDatabase } from "../tests/helpers/postgres";
import { hashPassword } from "../src/modules/auth/services/password";
import { grantUsersAdministrator } from "../prisma/user-permissions";
import { seedSystemRoles } from "../prisma/role-seed";

async function main() {
  await access(".next/BUILD_ID");
  const fixture = await isolatedDatabase();
  try {
    const password = randomBytes(24).toString("base64url");
    const organization = await fixture.database.organization.create({
      data: { name: "Organización E2E", code: "E2E" },
    });
    const hash = await hashPassword(password);
    await fixture.database.$transaction((tx) =>
      seedSystemRoles(tx, organization.id),
    );
    const foreignOrganization = await fixture.database.organization.create({
      data: { name: "Otra organización E2E", code: "FOREIGN_E2E" },
    });
    const foreign = await fixture.database.user.create({
      data: {
        organizationId: foreignOrganization.id,
        name: "Cuenta ajena E2E",
        email: "foreign@example.test",
        credential: { create: { passwordHash: hash } },
      },
    });
    await fixture.database.$transaction((tx) =>
      seedSystemRoles(tx, foreignOrganization.id, ["VIEWER"]),
    );
    const foreignReader = await fixture.database.role.findUniqueOrThrow({
      where: {
        organizationId_code: {
          organizationId: foreignOrganization.id,
          code: "VIEWER",
        },
      },
    });
    await fixture.database.userRole.create({
      data: {
        organizationId: foreignOrganization.id,
        userId: foreign.id,
        roleId: foreignReader.id,
      },
    });
    await fixture.database.site.create({
      data: {
        organizationId: foreignOrganization.id,
        name: "Centro de otra organización",
        code: "OTRO",
      },
    });
    const categoryReadPermission =
      await fixture.database.permission.findUniqueOrThrow({
        where: { code: "category.view" },
      });
    const personReadPermission =
      await fixture.database.permission.findUniqueOrThrow({
        where: { code: "person.view" },
      });
    const supplierReadPermission =
      await fixture.database.permission.findUniqueOrThrow({
        where: { code: "supplier.view" },
      });
    const foreignSupplier = await fixture.database.supplier.create({
      data: { organizationId: foreignOrganization.id, name: "Proveedor ajeno" },
    });
    const foreignPerson = await fixture.database.person.create({
      data: {
        organizationId: foreignOrganization.id,
        firstName: "Persona",
        lastName: "Ajena",
      },
    });
    for (const project of ["mobile", "tablet", "desktop"]) {
      await fixture.database.user.create({
        data: {
          organizationId: organization.id,
          name: "Cuenta E2E",
          email: `${project}@example.test`,
          credential: { create: { passwordHash: hash } },
        },
      });
      const admin = await fixture.database.user.create({
        data: {
          organizationId: organization.id,
          name: `Administrador ${project}`,
          email: `admin-${project}@example.test`,
          credential: { create: { passwordHash: hash } },
        },
      });
      await grantUsersAdministrator(fixture.database, admin.id);
      const assetCode = `ASSET_${project.toUpperCase()}`;
      await fixture.database.assetCategory.create({
        data: {
          organizationId: organization.id,
          name: `Categoría activos ${project}`,
          code: assetCode,
        },
      });
      const assetSite = await fixture.database.site.create({
        data: {
          organizationId: organization.id,
          name: `Centro activos ${project}`,
          code: assetCode,
        },
      });
      await fixture.database.location.create({
        data: {
          organizationId: organization.id,
          siteId: assetSite.id,
          name: `Sala activos ${project}`,
          code: assetCode,
          type: "ROOM",
        },
      });
      await fixture.database.person.create({
        data: {
          organizationId: organization.id,
          firstName: "Responsable",
          lastName: project,
          employeeNumber: assetCode,
        },
      });
      await fixture.database.supplier.create({
        data: {
          organizationId: organization.id,
          name: `Proveedor activos ${project}`,
          taxId: assetCode,
        },
      });
      const creator = await fixture.database.user.create({
        data: {
          organizationId: organization.id,
          name: `Creador ${project}`,
          email: `creator-${project}@example.test`,
          credential: { create: { passwordHash: hash } },
        },
      });
      const creatorPermissions = await fixture.database.permission.findMany({
        where: {
          code: {
            in: [
              "asset.view",
              "asset.create",
              "category.view",
              "location.view",
            ],
          },
        },
      });
      const creatorRole = await fixture.database.role.upsert({
        where: {
          organizationId_code: {
            organizationId: organization.id,
            code: "ASSET_CREATOR",
          },
        },
        update: {},
        create: {
          organizationId: organization.id,
          code: "ASSET_CREATOR",
          name: "Creación de borradores",
          permissions: {
            create: creatorPermissions.map((p) => ({ permissionId: p.id })),
          },
        },
      });
      await fixture.database.userRole.create({
        data: {
          organizationId: organization.id,
          userId: creator.id,
          roleId: creatorRole.id,
        },
      });

      const viewer = await fixture.database.user.create({
        data: {
          organizationId: organization.id,
          name: `Consulta ${project}`,
          email: `viewer-${project}@example.test`,
          credential: { create: { passwordHash: hash } },
        },
      });
      const permission = await fixture.database.permission.findUniqueOrThrow({
        where: { code: "user.view" },
      });
      const role = await fixture.database.role.upsert({
        where: {
          organizationId_code: {
            organizationId: organization.id,
            code: "USER_DIRECTORY_VIEWER",
          },
        },
        update: {},
        create: {
          organizationId: organization.id,
          code: "USER_DIRECTORY_VIEWER",
          name: "Consulta de usuarios",
          permissions: {
            create: [
              { permissionId: permission.id },
              { permissionId: categoryReadPermission.id },
              { permissionId: personReadPermission.id },
              { permissionId: supplierReadPermission.id },
            ],
          },
        },
      });
      await fixture.database.userRole.create({
        data: {
          organizationId: organization.id,
          userId: viewer.id,
          roleId: role.id,
        },
      });
    }
    const exitCode = await new Promise<number>((resolve, reject) => {
      const child = spawn(
        process.execPath,
        [
          "node_modules/@playwright/test/cli.js",
          "test",
          ...process.argv.slice(2),
        ],
        {
          stdio: "inherit",
          env: {
            ...process.env,
            APP_ENV: "development",
            DATABASE_URL: fixture.url,
            DIRECT_URL: fixture.url,
            AUTH_SECRET: randomBytes(48).toString("base64url"),
            NEXTAUTH_URL: "http://127.0.0.1:3105",
            E2E_PASSWORD: password,
            E2E_FOREIGN_SUPPLIER_ID: foreignSupplier.id,
            E2E_FOREIGN_PERSON_ID: foreignPerson.id,
            E2E_FOREIGN_USER_ID: foreign.id,
            BITACORA_E2E_ISOLATED: "true",
          },
        },
      );
      child.on("error", reject);
      child.on("exit", (code) => resolve(code ?? 1));
    });
    process.exitCode = exitCode;
  } finally {
    await fixture.close();
  }
}

main().catch(() => {
  console.error(
    "No se pudo completar E2E. Revisa el build, PostgreSQL local y la instalación de Chromium.",
  );
  process.exitCode = 1;
});
