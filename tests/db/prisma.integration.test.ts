import "../../scripts/load-env";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import pg from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { expect, it } from "vitest";
import { PrismaClient } from "../../src/generated/prisma/client";
import { databasePoolConfig, databaseUrl } from "../../src/db/connection";
import { assertDevelopmentSeed, seedDevelopment } from "../../prisma/seed-data";
import {
  permissionDescriptions,
  systemRoles,
} from "../../src/modules/permissions/catalog";

it("reproduce migraciones, restricciones y seed en PostgreSQL aislado", async () => {
  assertDevelopmentSeed();
  const administrativeUrl = databaseUrl("DIRECT_URL");
  if (
    !["localhost", "127.0.0.1", "[::1]"].includes(administrativeUrl.hostname)
  ) {
    throw new Error("La integración solo admite PostgreSQL en loopback local.");
  }
  // A new database for every run; never reset or truncate bitacora_dev.
  const name = `bitacora_test_${randomUUID().replaceAll("-", "")}`;
  const administrator = new pg.Client(databasePoolConfig("DIRECT_URL"));
  administrator.on("error", () => {});
  let created = false;
  let database: PrismaClient | undefined;
  await administrator.connect();
  try {
    await administrator.query(`CREATE DATABASE "${name}"`);
    created = true;
    const testUrl = new URL(administrativeUrl);
    testUrl.pathname = `/${name}`;
    const environment = {
      ...process.env,
      APP_ENV: "development",
      DIRECT_URL: testUrl.toString(),
      DATABASE_URL: testUrl.toString(),
    };
    function migrate() {
      // Never forward raw CLI errors: they may contain connection information.
      try {
        return execFileSync(
          process.execPath,
          ["node_modules/prisma/build/index.js", "migrate", "deploy"],
          { env: environment, encoding: "utf8", timeout: 30000, stdio: "pipe" },
        );
      } catch {
        throw new Error("Falló migrate deploy en la base temporal de prueba.");
      }
    }
    expect(migrate()).toContain("successfully applied");
    expect(migrate()).toContain("No pending migrations");
    database = new PrismaClient({
      adapter: new PrismaPg(databasePoolConfig("DATABASE_URL", environment)),
      log: [],
      errorFormat: "minimal",
    });

    await seedDevelopment(database);
    const original = await database.organization.findUniqueOrThrow({
      where: { code: "BITACORA_DEMO" },
    });
    expect(original.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(original.status).toBe("ACTIVE");
    expect(original.createdAt).toBeInstanceOf(Date);
    const site = await database.site.findUniqueOrThrow({
      where: {
        organizationId_code: { organizationId: original.id, code: "PRINCIPAL" },
      },
    });
    const editedSite = await database.site.update({
      where: { id: site.id },
      data: {
        name: "Centro editado",
        code: "NUEVO_CODIGO",
        status: "INACTIVE",
      },
    });

    await database.organization.update({
      where: { id: original.id },
      data: { name: "Nombre editado", status: "INACTIVE" },
    });
    const edited = await database.organization.findUniqueOrThrow({
      where: { id: original.id },
    });
    await seedDevelopment(database);
    expect(await database.organization.count()).toBe(1);
    expect(
      await database.site.findMany({ where: { organizationId: original.id } }),
    ).toEqual([editedSite]);
    expect(await database.permission.count()).toBe(
      Object.keys(permissionDescriptions).length,
    );
    const roles = await database.role.findMany({
      where: { organizationId: original.id },
      select: {
        code: true,
        isSystem: true,
        permissions: { select: { permission: { select: { code: true } } } },
      },
    });
    expect(roles.map(({ code }) => code).sort()).toEqual(
      Object.keys(systemRoles).sort(),
    );
    for (const [code, preset] of Object.entries(systemRoles)) {
      const persisted = roles.find((role) => role.code === code)!;
      expect(persisted.isSystem).toBe(true);
      expect(
        persisted.permissions.map(({ permission }) => permission.code).sort(),
      ).toEqual([...preset.permissions].sort());
    }
    expect(await database.userRole.count()).toBe(0);
    expect(
      await database.organization.findUniqueOrThrow({
        where: { code: "BITACORA_DEMO" },
      }),
    ).toEqual(edited);

    await expect(
      database.organization.create({
        data: { name: "Duplicada", code: "BITACORA_DEMO" },
      }),
    ).rejects.toMatchObject({ code: "P2002" });
    await database.$disconnect();
    database = new PrismaClient({
      adapter: new PrismaPg(databasePoolConfig("DATABASE_URL", environment)),
      log: [],
    });
    expect(await database.organization.count()).toBe(1);
    const types = await database.$queryRaw<Array<{ data_type: string }>>`
      SELECT data_type FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'Organization'
      AND column_name IN ('createdAt', 'updatedAt')
    `;
    expect(types).toEqual([
      { data_type: "timestamp with time zone" },
      { data_type: "timestamp with time zone" },
    ]);
  } finally {
    try {
      await database?.$disconnect();
    } finally {
      try {
        if (created) {
          // Only the database created by this run, with no FORCE disconnects.
          await administrator.query(`DROP DATABASE "${name}"`);
        }
      } finally {
        await administrator.end();
      }
    }
  }
}, 90000);
