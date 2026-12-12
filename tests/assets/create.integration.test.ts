import { afterAll, beforeAll, expect, it } from "vitest";
import { grantUsersAdministrator } from "../../prisma/user-permissions";
import type { Principal } from "../../src/modules/auth/session-claims";
import { authenticationService } from "../../src/modules/auth/services/authentication";
import { assetsService } from "../../src/modules/assets/service";
import { lockOrganizationAccess } from "../../src/modules/permissions/organization-access";
import { isolatedDatabase } from "../helpers/postgres";
let fixture: Awaited<ReturnType<typeof isolatedDatabase>>;
let service: ReturnType<typeof assetsService>;
let admin: Principal, limited: Principal, reader: Principal;
let org: string,
  otherOrg: string,
  categoryId: string,
  locationId: string,
  personId: string,
  supplierId: string,
  siteId: string;
let foreign: {
  categoryId: string;
  locationId: string;
  responsiblePersonId: string;
  supplierId: string;
};
async function account(name: string, permissions: string[]) {
  const db = fixture.database;
  const user = await db.user.create({
    data: { organizationId: org, name, email: `${name}@example.test` },
  });
  const session = await authenticationService(db).openSession(user.id);
  if (permissions.length) {
    const role = await db.role.create({
      data: {
        organizationId: org,
        name,
        code: name,
        permissions: {
          create: (
            await db.permission.findMany({
              where: { code: { in: permissions } },
            })
          ).map((p) => ({ permissionId: p.id })),
        },
      },
    });
    await db.userRole.create({
      data: { organizationId: org, userId: user.id, roleId: role.id },
    });
  }
  return { sub: user.id, sessionId: session.id };
}
async function catalogs(organizationId: string, code: string) {
  const db = fixture.database;
  const category = await db.assetCategory.create({
      data: { organizationId, name: code, code },
    }),
    site = await db.site.create({ data: { organizationId, name: code, code } });
  const location = await db.location.create({
      data: { organizationId, siteId: site.id, name: code, code, type: "ROOM" },
    }),
    person = await db.person.create({
      data: { organizationId, firstName: code, lastName: "Persona" },
    }),
    supplier = await db.supplier.create({
      data: { organizationId, name: code },
    });
  return {
    categoryId: category.id,
    locationId: location.id,
    responsiblePersonId: person.id,
    supplierId: supplier.id,
    siteId: site.id,
  };
}
function input() {
  return {
    name: " Portátil ",
    categoryId,
    locationId,
    responsiblePersonId: null,
    supplierId: null,
  };
}
beforeAll(async () => {
  fixture = await isolatedDatabase();
  service = assetsService(fixture.database);
  const db = fixture.database;
  org = (
    await db.organization.create({ data: { code: "OWN", name: "Propia" } })
  ).id;
  otherOrg = (
    await db.organization.create({ data: { code: "OTHER", name: "Ajena" } })
  ).id;
  admin = await account("admin", []);
  await grantUsersAdministrator(db, admin.sub);
  limited = await account("creator", [
    "asset.view",
    "asset.create",
    "category.view",
    "location.view",
  ]);
  reader = await account("reader", ["asset.view"]);
  const own = await catalogs(org, "OWN");
  categoryId = own.categoryId;
  locationId = own.locationId;
  personId = own.responsiblePersonId;
  supplierId = own.supplierId;
  siteId = own.siteId;
  foreign = await catalogs(otherOrg, "FOREIGN");
}, 45000);
afterAll(async () => {
  await fixture?.close();
});
it("guarda borradores mínimos y completos con identidad y dinero exacto", async () => {
  const first = await service.create(limited, input());
  expect(first).toMatchObject({
    name: "Portátil",
    status: "DRAFT",
    inventoryNumber: null,
    purchasePrice: null,
    responsiblePerson: null,
    supplier: null,
  });
  const complete = await service.create(admin, {
    ...input(),
    responsiblePersonId: personId,
    supplierId,
    description: " Descripción ",
    serialNumber: " SER-1 ",
    manufacturer: "Marca",
    model: "Modelo",
    invoiceNumber: "FACT-1",
    purchasePrice: "999999999999999.9999",
    currency: "EUR",
    purchaseDate: "2024-02-29",
    warrantyUntil: "2028-12-31",
  });
  expect(complete).toMatchObject({
    purchasePrice: "999999999999999.9999",
    currency: "EUR",
    purchaseDate: "2024-02-29",
    warrantyUntil: "2028-12-31",
    description: "Descripción",
    serialNumber: "SER-1",
  });
  expect(
    await fixture.database.asset.findUniqueOrThrow({ where: { id: first.id } }),
  ).toMatchObject({
    organizationId: org,
    createdBy: limited.sub,
    updatedBy: limited.sub,
    description: null,
    version: 0,
    status: "DRAFT",
  });
});
it("exige sesión y permisos de creación y de todos los catálogos utilizados", async () => {
  await expect(
    service.create({ ...admin, sessionId: crypto.randomUUID() }, input()),
  ).rejects.toHaveProperty("code", "UNAUTHENTICATED");
  await expect(service.create(reader, input())).rejects.toHaveProperty(
    "code",
    "FORBIDDEN",
  );
  await expect(
    service.search(reader, { kind: "category" }),
  ).rejects.toHaveProperty("code", "FORBIDDEN");
  for (const data of [{ responsiblePersonId: personId }, { supplierId }])
    await expect(
      service.create(limited, { ...input(), ...data }),
    ).rejects.toHaveProperty("code", "FORBIDDEN");
  const noCatalog = await account("nocatalog", ["asset.view", "asset.create"]);
  await expect(service.create(noCatalog, input())).rejects.toHaveProperty(
    "code",
    "FORBIDDEN",
  );
  await expect(
    service.search(noCatalog, { kind: "location" }),
  ).rejects.toHaveProperty("code", "FORBIDDEN");
});
it("rechaza IDs ajenos e inactivos sin insertar activos parciales", async () => {
  const db = fixture.database,
    before = await db.asset.count();
  for (const [field, id, code] of [
    ["categoryId", foreign.categoryId, "INVALID_CATEGORY"],
    ["locationId", foreign.locationId, "INVALID_LOCATION"],
    ["responsiblePersonId", foreign.responsiblePersonId, "INVALID_PERSON"],
    ["supplierId", foreign.supplierId, "INVALID_SUPPLIER"],
  ] as const)
    await expect(
      service.create(admin, { ...input(), [field]: id }),
    ).rejects.toHaveProperty("code", code);
  expect(
    (await service.search(admin, { kind: "category", q: "FOREIGN" })).options,
  ).toEqual([]);
  expect(
    (await service.search(admin, { kind: "location", q: "FOREIGN" })).options,
  ).toEqual([]);
  for (const [field, id, delegate, code] of [
    ["categoryId", categoryId, "assetCategory", "INVALID_CATEGORY"],
    ["locationId", locationId, "location", "INVALID_LOCATION"],
    ["responsiblePersonId", personId, "person", "INVALID_PERSON"],
    ["supplierId", supplierId, "supplier", "INVALID_SUPPLIER"],
  ] as const) {
    // Update through the shared mutation lock, as catalog services do.
    await db.$transaction(async (tx) => {
      await lockOrganizationAccess(tx, org);
      switch (delegate) {
        case "assetCategory":
          await tx.assetCategory.update({
            where: { id },
            data: { status: "INACTIVE" },
          });
          break;
        case "location":
          await tx.location.update({
            where: { id },
            data: { status: "INACTIVE" },
          });
          break;
        case "person":
          await tx.person.update({
            where: { id },
            data: { status: "INACTIVE" },
          });
          break;
        case "supplier":
          await tx.supplier.update({
            where: { id },
            data: { status: "INACTIVE" },
          });
      }
    });
    await expect(
      service.create(admin, { ...input(), [field]: id }),
    ).rejects.toHaveProperty("code", code);
    switch (delegate) {
      case "assetCategory":
        await db.assetCategory.update({
          where: { id },
          data: { status: "ACTIVE" },
        });
        break;
      case "location":
        await db.location.update({ where: { id }, data: { status: "ACTIVE" } });
        break;
      case "person":
        await db.person.update({ where: { id }, data: { status: "ACTIVE" } });
        break;
      case "supplier":
        await db.supplier.update({ where: { id }, data: { status: "ACTIVE" } });
    }
  }
  expect(await db.asset.count()).toBe(before);
});
it("rechaza jerarquías inactivas y ordena la carrera con una desactivación", async () => {
  const db = fixture.database;
  const parent = await db.location.create({
    data: {
      organizationId: org,
      siteId,
      name: "Superior",
      code: "PARENT",
      type: "FLOOR",
    },
  });
  await db.location.update({
    where: { id: locationId },
    data: { parentId: parent.id },
  });
  await db.location.update({
    where: { id: parent.id },
    data: { status: "INACTIVE" },
  });
  await expect(service.create(admin, input())).rejects.toHaveProperty(
    "code",
    "INVALID_LOCATION",
  );
  expect(
    (await service.search(admin, { kind: "location", q: "OWN" })).options.some(
      (x) => x.id === locationId,
    ),
  ).toBe(false);
  await db.location.update({
    where: { id: parent.id },
    data: { status: "ACTIVE" },
  });
  await db.site.update({ where: { id: siteId }, data: { status: "INACTIVE" } });
  await expect(service.create(admin, input())).rejects.toHaveProperty(
    "code",
    "INVALID_LOCATION",
  );
  await db.site.update({ where: { id: siteId }, data: { status: "ACTIVE" } });
  const categoryParent = await db.assetCategory.create({
    data: { organizationId: org, name: "Superior", code: "PARENT" },
  });
  await db.assetCategory.update({
    where: { id: categoryId },
    data: { parentId: categoryParent.id },
  });
  let pending: Promise<unknown> | undefined;
  await db.$transaction(async (tx) => {
    await lockOrganizationAccess(tx, org);
    pending = service.create(admin, input());
    // Attach immediately so rejection never becomes an unhandled rejection.
    void pending.catch(() => undefined);
    await tx.assetCategory.update({
      where: { id: categoryParent.id },
      data: { status: "INACTIVE" },
    });
  });
  await expect(pending).rejects.toHaveProperty("code", "INVALID_CATEGORY");
  expect(
    (await service.search(admin, { kind: "category", q: "OWN" })).options,
  ).toEqual([]);
  await db.assetCategory.update({
    where: { id: categoryParent.id },
    data: { status: "ACTIVE" },
  });
});
it("pagina búsquedas literales y rechaza datos protegidos e inválidos", async () => {
  const db = fixture.database;
  await db.assetCategory.createMany({
    data: Array.from({ length: 22 }, (_, i) => ({
      organizationId: org,
      name: `Lote ${String(i).padStart(2, "0")}`,
      code: `LOT_${i}`,
    })),
  });
  expect(
    (await service.search(admin, { kind: "category", q: "LOT_" })).options,
  ).toHaveLength(20);
  expect(
    await service.search(admin, { kind: "category", q: "LOT_", page: 2 }),
  ).toMatchObject({ hasNext: false, page: 2, options: expect.any(Array) });
  expect(
    (await service.search(admin, { kind: "category", q: "LOT_", page: 2 }))
      .options,
  ).toHaveLength(2);
  expect(
    (await service.search(admin, { kind: "category", q: "%" })).options,
  ).toEqual([]);
  const before = await db.asset.count();
  for (const values of [
    { organizationId: otherOrg },
    { status: "ACTIVE" },
    { inventoryNumber: "MANUAL" },
    { purchasePrice: "1.00001", currency: "EUR" },
  ])
    await expect(
      service.create(admin, { ...input(), ...values }),
    ).rejects.toHaveProperty("code", "INVALID_INPUT");
  expect(await db.asset.count()).toBe(before);
  await db.authSession.update({
    where: { id: limited.sessionId },
    data: { revokedAt: new Date() },
  });
  await expect(service.create(limited, input())).rejects.toHaveProperty(
    "code",
    "UNAUTHENTICATED",
  );
});
