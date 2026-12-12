import { afterAll, beforeAll, expect, it } from "vitest";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "../../src/generated/prisma/client";
import { databasePoolConfig } from "../../src/db/connection";
import { isolatedDatabase } from "../helpers/postgres";

let fixture: Awaited<ReturnType<typeof isolatedDatabase>>;
async function catalog(database: PrismaClient, code: string) {
  const organization = await database.organization.create({
    data: { name: code, code },
  });
  const organizationId = organization.id;
  const user = await database.user.create({
    data: {
      organizationId,
      name: code,
      email: `${code.toLowerCase()}@example.test`,
    },
  });
  const category = await database.assetCategory.create({
    data: { organizationId, name: code, code },
  });
  const site = await database.site.create({
    data: { organizationId, name: code, code },
  });
  const location = await database.location.create({
    data: { organizationId, siteId: site.id, name: code, code, type: "ROOM" },
  });
  const person = await database.person.create({
    data: { organizationId, firstName: code, lastName: "Prueba" },
  });
  const supplier = await database.supplier.create({
    data: { organizationId, name: code },
  });
  return { organization, user, category, site, location, person, supplier };
}
let own: Awaited<ReturnType<typeof catalog>>;
let foreign: typeof own;
function asset(
  overrides: Partial<Prisma.AssetUncheckedCreateInput> = {},
): Prisma.AssetUncheckedCreateInput {
  return {
    organizationId: own.organization.id,
    name: "Portátil",
    categoryId: own.category.id,
    locationId: own.location.id,
    createdBy: own.user.id,
    updatedBy: own.user.id,
    ...overrides,
  };
}
beforeAll(async () => {
  fixture = await isolatedDatabase();
  own = await catalog(fixture.database, "OWN");
  foreign = await catalog(fixture.database, "FOREIGN");
}, 45000);
afterAll(async () => {
  await fixture?.close();
});

it("persiste borradores con identificadores aleatorios y opcionales vacíos", async () => {
  const db = fixture.database;
  const first = await db.asset.create({ data: asset() });
  const second = await db.asset.create({ data: asset() });
  const uuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
  expect(first.id).toMatch(uuid);
  expect(first.publicId).toMatch(uuid);
  expect(
    new Set([first.id, first.publicId, second.id, second.publicId]).size,
  ).toBe(4);
  expect(first).toMatchObject({
    status: "DRAFT",
    version: 0,
    inventoryNumber: null,
    description: null,
    responsiblePersonId: null,
    supplierId: null,
    serialNumber: null,
    manufacturer: null,
    model: null,
    purchaseDate: null,
    purchasePrice: null,
    currency: null,
    invoiceNumber: null,
    warrantyUntil: null,
    createdBy: own.user.id,
    updatedBy: own.user.id,
  });
  expect(first.createdAt).toBeInstanceOf(Date);
  expect(first.updatedAt).toBeInstanceOf(Date);
  const details = await db.asset.findUniqueOrThrow({
    where: {
      organizationId_id: { organizationId: own.organization.id, id: first.id },
    },
    include: { category: true, location: true, creator: true, updater: true },
  });
  expect(details.category.id).toBe(own.category.id);
  expect(details.location.id).toBe(own.location.id);
  expect(details.creator.id).toBe(own.user.id);
  expect(details.updater.id).toBe(own.user.id);
});

it("conserva dinero exacto, días civiles y timestamps UTC al reconectar", async () => {
  const db = fixture.database;
  const saved = await db.asset.create({
    data: asset({
      description: "Equipo completo",
      responsiblePersonId: own.person.id,
      supplierId: own.supplier.id,
      serialNumber: "SERIAL-1",
      manufacturer: "Fabricante",
      model: "Modelo",
      invoiceNumber: "FACTURA-1",
      purchasePrice: new Prisma.Decimal("999999999999999.9999"),
      currency: "EUR",
      purchaseDate: new Date("2026-01-01T00:00:00.000Z"),
      warrantyUntil: new Date("2028-12-31T00:00:00.000Z"),
      createdAt: new Date("2026-01-01T01:30:00+02:00"),
    }),
  });
  const connection = new PrismaClient({
    adapter: new PrismaPg(
      databasePoolConfig("DATABASE_URL", {
        ...process.env,
        DATABASE_URL: fixture.url,
      }),
    ),
    log: [],
    errorFormat: "minimal",
  });
  try {
    const persisted = await connection.asset.findUniqueOrThrow({
      where: { id: saved.id },
      include: { supplier: true, responsiblePerson: true },
    });
    // Prisma connections stay in UTC. Check the DB's civil-date behavior using
    // text projections, without changing the adapter's timestamp read contract.
    const civilDates = await connection.$transaction(async (tx) => {
      await tx.$executeRaw`SET LOCAL TIME ZONE 'Pacific/Honolulu'`;
      return tx.$queryRaw<
        { purchaseDate: string; warrantyUntil: string; createdUtc: string }[]
      >`
        SELECT "purchaseDate"::text AS "purchaseDate", "warrantyUntil"::text AS "warrantyUntil",
          to_char("createdAt" AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "createdUtc"
        FROM "Asset" WHERE id = ${saved.id}::uuid
      `;
    });
    expect(civilDates).toEqual([
      {
        purchaseDate: "2026-01-01",
        warrantyUntil: "2028-12-31",
        createdUtc: "2025-12-31T23:30:00.000Z",
      },
    ]);
    expect(persisted.purchasePrice?.toFixed(4)).toBe("999999999999999.9999");
    expect(persisted.purchaseDate?.toISOString()).toBe(
      "2026-01-01T00:00:00.000Z",
    );
    expect(persisted.warrantyUntil?.toISOString()).toBe(
      "2028-12-31T00:00:00.000Z",
    );
    expect(persisted.createdAt.toISOString()).toBe("2025-12-31T23:30:00.000Z");
    expect(persisted.supplier?.id).toBe(own.supplier.id);
    expect(persisted.responsiblePerson?.id).toBe(own.person.id);
    expect(persisted).toMatchObject({
      serialNumber: "SERIAL-1",
      manufacturer: "Fabricante",
      model: "Modelo",
      invoiceNumber: "FACTURA-1",
    });
    const columns = await connection.$queryRaw<
      { column_name: string; data_type: string }[]
    >`
      SELECT column_name, data_type FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'Asset'
      AND column_name IN ('createdAt','updatedAt','purchaseDate','warrantyUntil')
      ORDER BY column_name
    `;
    expect(columns).toEqual([
      { column_name: "createdAt", data_type: "timestamp with time zone" },
      { column_name: "purchaseDate", data_type: "date" },
      { column_name: "updatedAt", data_type: "timestamp with time zone" },
      { column_name: "warrantyUntil", data_type: "date" },
    ]);
  } finally {
    await connection.$disconnect();
  }
});

it("rechaza relaciones entre organizaciones para todos los catálogos y actores", async () => {
  const db = fixture.database;
  const fields = {
    categoryId: foreign.category.id,
    locationId: foreign.location.id,
    responsiblePersonId: foreign.person.id,
    supplierId: foreign.supplier.id,
    createdBy: foreign.user.id,
    updatedBy: foreign.user.id,
    organizationId: foreign.organization.id,
  };
  for (const [field, value] of Object.entries(fields)) {
    await expect(
      db.asset.create({ data: asset({ [field]: value }) }),
    ).rejects.toHaveProperty("code", "P2003");
  }
  await expect(
    db.asset.create({ data: asset({ organizationId: crypto.randomUUID() }) }),
  ).rejects.toHaveProperty("code", "P2003");
  const ownAsset = await db.asset.create({ data: asset() });
  for (const [field, value] of Object.entries(fields)) {
    await expect(
      db.asset.update({ where: { id: ownAsset.id }, data: { [field]: value } }),
    ).rejects.toHaveProperty("code", "P2003");
  }
  expect(
    await db.asset.findUniqueOrThrow({ where: { id: ownAsset.id } }),
  ).toMatchObject({
    organizationId: own.organization.id,
    categoryId: own.category.id,
    locationId: own.location.id,
    createdBy: own.user.id,
    updatedBy: own.user.id,
    responsiblePersonId: null,
    supplierId: null,
  });
});

it("impide borrar entidades de negocio referenciadas por un activo", async () => {
  const db = fixture.database;
  // Each referenced entity has no other dependents that could mask Asset's FKs.
  const isolated = await catalog(db, "REFERENCED");
  await db.asset.create({
    data: asset({
      organizationId: isolated.organization.id,
      categoryId: isolated.category.id,
      locationId: isolated.location.id,
      responsiblePersonId: isolated.person.id,
      supplierId: isolated.supplier.id,
      createdBy: isolated.user.id,
      updatedBy: isolated.user.id,
    }),
  });
  for (const work of [
    () => db.assetCategory.delete({ where: { id: isolated.category.id } }),
    () => db.location.delete({ where: { id: isolated.location.id } }),
    () => db.person.delete({ where: { id: isolated.person.id } }),
    () => db.supplier.delete({ where: { id: isolated.supplier.id } }),
    () => db.user.delete({ where: { id: isolated.user.id } }),
  ])
    await expect(work()).rejects.toHaveProperty("code", "P2003");
});

it("impone unicidad por organización y global para publicId, sin numerar borradores", async () => {
  const db = fixture.database;
  const numbered = await db.asset.create({
    data: asset({ inventoryNumber: "FIXTURE-0001" }),
  });
  await expect(
    db.asset.create({
      data: asset({ inventoryNumber: numbered.inventoryNumber }),
    }),
  ).rejects.toHaveProperty("code", "P2002");
  await expect(
    db.asset.create({ data: asset({ publicId: numbered.publicId }) }),
  ).rejects.toHaveProperty("code", "P2002");
  const other = await db.asset.create({
    data: asset({
      organizationId: foreign.organization.id,
      categoryId: foreign.category.id,
      locationId: foreign.location.id,
      createdBy: foreign.user.id,
      updatedBy: foreign.user.id,
      inventoryNumber: numbered.inventoryNumber,
    }),
  });
  expect(other.inventoryNumber).toBe(numbered.inventoryNumber);
  expect(
    await db.asset.count({
      where: { organizationId: own.organization.id, inventoryNumber: null },
    }),
  ).toBeGreaterThan(1);
});

it("rechaza importes inválidos, monedas incompletas, nombres vacíos y datos obligatorios ausentes", async () => {
  const db = fixture.database;
  for (const values of [
    { purchasePrice: new Prisma.Decimal("-0.0001"), currency: "EUR" },
    { purchasePrice: new Prisma.Decimal("1") },
    { currency: "EUR" },
    { purchasePrice: new Prisma.Decimal("1"), currency: "eur" },
    { purchasePrice: new Prisma.Decimal("1"), currency: "EU" },
    { purchasePrice: new Prisma.Decimal("NaN"), currency: "EUR" },
    { name: "   " },
    { inventoryNumber: " " },
  ])
    await expect(
      db.asset.create({ data: asset(values) }),
    ).rejects.toHaveProperty("code", "P2039");
  const zero = await db.asset.create({
    data: asset({ purchasePrice: new Prisma.Decimal("0"), currency: "EUR" }),
  });
  expect(zero.purchasePrice?.toString()).toBe("0");
  await expect(
    db.$executeRaw`INSERT INTO "Asset" ("organizationId","name","categoryId","locationId","createdBy") VALUES (${own.organization.id}::uuid,'Incompleto',${own.category.id}::uuid,${own.location.id}::uuid,${own.user.id}::uuid)`,
  ).rejects.toThrow(/23502/);
  await expect(
    db.$executeRaw`INSERT INTO "Asset" ("organizationId","name","createdBy","updatedBy") VALUES (${own.organization.id}::uuid,'Sin categoría y ubicación',${own.user.id}::uuid,${own.user.id}::uuid)`,
  ).rejects.toThrow(/23502/);
  const states = await db.$queryRaw<
    { enumlabel: string }[]
  >`SELECT enumlabel FROM pg_enum WHERE enumtypid = '"AssetStatus"'::regtype ORDER BY enumsortorder`;
  expect(states).toEqual([{ enumlabel: "DRAFT" }]);
});
