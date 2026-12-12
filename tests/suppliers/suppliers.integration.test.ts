import { afterAll, beforeAll, expect, it } from "vitest";
import { grantUsersAdministrator } from "../../prisma/user-permissions";
import type { Principal } from "../../src/modules/auth/session-claims";
import { authenticationService } from "../../src/modules/auth/services/authentication";
import { suppliersService } from "../../src/modules/suppliers/service";
import { isolatedDatabase } from "../helpers/postgres";

let fixture: Awaited<ReturnType<typeof isolatedDatabase>>;
let suppliers: ReturnType<typeof suppliersService>;
let admin: Principal;
let reader: Principal;
let plain: Principal;
let ownId: string;
let otherId: string;

beforeAll(async () => {
  fixture = await isolatedDatabase();
  const db = fixture.database;
  suppliers = suppliersService(db);
  const auth = authenticationService(db);
  const own = await db.organization.create({
    data: { name: "Primera", code: "FIRST" },
  });
  const other = await db.organization.create({
    data: { name: "Segunda", code: "SECOND" },
  });
  ownId = own.id;
  otherId = other.id;
  async function account(name: string) {
    const user = await db.user.create({
      data: { name, email: `${name}@example.test`, organizationId: ownId },
    });
    const session = await auth.openSession(user.id);
    return { sub: user.id, sessionId: session.id };
  }
  admin = await account("admin");
  reader = await account("consulta");
  plain = await account("base");
  await grantUsersAdministrator(db, admin.sub);
  const permission = await db.permission.findUniqueOrThrow({
    where: { code: "supplier.view" },
  });
  const role = await db.role.create({
    data: {
      organizationId: ownId,
      name: "Consulta de proveedores",
      code: "SUPPLIER_VIEWER",
      permissions: { create: { permissionId: permission.id } },
    },
  });
  await db.userRole.create({
    data: { organizationId: ownId, roleId: role.id, userId: reader.sub },
  });
}, 45000);

afterAll(async () => {
  await fixture?.close();
});

function create(taxId: string, name = "Proveedor de prueba") {
  return suppliers.create(admin, {
    name,
    taxId,
    email: "",
    phone: "",
    address: "",
  });
}
async function request(id: string, status = "ACTIVE") {
  const { name, taxId, email, phone, address, version } =
    await suppliers.detail(admin, id);
  return {
    id,
    name,
    version,
    status,
    taxId: taxId ?? "",
    email: email ?? "",
    phone: phone ?? "",
    address: address ?? "",
  };
}
it("verifica sesión y permisos en cada consulta y mutación", async () => {
  const own = await create("AUTH");
  const input = await request(own.id);
  const absent = { ...admin, sessionId: crypto.randomUUID() };
  for (const [principal, code] of [
    [absent, "UNAUTHENTICATED"],
    [plain, "FORBIDDEN"],
  ] as const) {
    for (const work of [
      () => suppliers.list(principal, {}),
      () => suppliers.search(principal, {}),
      () => suppliers.detail(principal, own.id),
      () => suppliers.select(principal, own.id),
      () => suppliers.create(principal, { name: "Sin acceso" }),
      () => suppliers.update(principal, input),
    ])
      await expect(work()).rejects.toHaveProperty("code", code);
  }
  await expect(
    suppliers.create(reader, { name: "Consulta" }),
  ).rejects.toHaveProperty("code", "FORBIDDEN");
  await expect(suppliers.update(reader, input)).rejects.toHaveProperty(
    "code",
    "FORBIDDEN",
  );
  const db = fixture.database;
  const permission = await db.permission.findUniqueOrThrow({
    where: { code: "supplier.manage" },
  });
  const role = await db.role.create({
    data: {
      organizationId: ownId,
      name: "Solo gestión",
      code: "MANAGE_ONLY",
      permissions: { create: { permissionId: permission.id } },
    },
  });
  await db.userRole.create({
    data: { organizationId: ownId, roleId: role.id, userId: plain.sub },
  });
  await expect(
    suppliers.create(plain, { name: "Sin consulta" }),
  ).rejects.toHaveProperty("code", "FORBIDDEN");
});
it("aísla por organización listados, opciones y acceso por ID", async () => {
  const db = fixture.database;
  const own = await create("SHARED", "Compartido");
  const foreign = await db.supplier.create({
    data: { organizationId: otherId, name: "Compartido", taxId: "SHARED" },
  });
  expect(
    (await suppliers.list(reader, { q: "Compartido" })).suppliers,
  ).toMatchObject([{ id: own.id }]);
  expect((await suppliers.search(reader, { q: "SHARED" })).options).toEqual([
    { id: own.id, name: "Compartido", taxId: "SHARED" },
  ]);
  for (const work of [
    () => suppliers.detail(admin, foreign.id),
    () => suppliers.select(admin, foreign.id),
    () =>
      suppliers.update(admin, {
        id: foreign.id,
        name: "Cambiado",
        status: "INACTIVE",
        version: 0,
      }),
  ])
    await expect(work()).rejects.toHaveProperty("code", "NOT_FOUND");
  await expect(
    db.supplier.create({
      data: { organizationId: crypto.randomUUID(), name: "Sin organización" },
    }),
  ).rejects.toHaveProperty("code", "P2003");
  expect(
    (await db.supplier.findUniqueOrThrow({ where: { id: foreign.id } })).status,
  ).toBe("ACTIVE");
});
it("conserva opcionales y fichas al desactivar, revalidando la selección", async () => {
  const own = await create("ACTIVE");
  expect(await suppliers.detail(reader, own.id)).toMatchObject({
    email: null,
    phone: null,
    address: null,
    status: "ACTIVE",
    version: 0,
  });
  expect(
    (await suppliers.list(reader, {})).suppliers.some((x) => x.id === own.id),
  ).toBe(true);
  const options = await suppliers.search(reader, { q: "ACTIVE" });
  expect(Object.keys(options.options[0]).sort()).toEqual([
    "id",
    "name",
    "taxId",
  ]);
  expect(await suppliers.select(reader, own.id)).toEqual({ id: own.id });
  await suppliers.update(admin, {
    ...(await request(own.id, "INACTIVE")),
    address: " Calle 2 ",
  });
  expect((await suppliers.search(reader, { q: "ACTIVE" })).options).toEqual([]);
  await expect(
    suppliers.select(reader, options.options[0].id),
  ).rejects.toHaveProperty("code", "INACTIVE");
  expect(
    (await suppliers.list(reader, { q: "ACTIVE", status: "INACTIVE" }))
      .suppliers,
  ).toMatchObject([{ id: own.id, address: "Calle 2" }]);
  await suppliers.update(admin, await request(own.id));
  expect(await suppliers.select(reader, own.id)).toEqual({ id: own.id });
  const empty = await suppliers.create(admin, { name: "Sin identificación" });
  expect(await suppliers.detail(reader, empty.id)).toMatchObject({
    taxId: null,
    email: null,
    phone: null,
    address: null,
  });
  expect(
    (await suppliers.search(reader, { q: "Sin identificación" })).options,
  ).toMatchObject([{ id: empty.id, taxId: null }]);
});
it("admite duplicados, pagina y trata los comodines como texto literal", async () => {
  await fixture.database.supplier.createMany({
    data: Array.from({ length: 22 }, () => ({
      organizationId: ownId,
      name: "Lote",
      taxId: "LOT_",
    })),
  });
  const first = await suppliers.search(reader, { q: "LOT_" }),
    second = await suppliers.search(reader, { q: "LOT_", page: 2 });
  expect(first.options).toHaveLength(20);
  expect(first.hasNext).toBe(true);
  expect(second.options).toHaveLength(2);
  expect(second.hasNext).toBe(false);
  expect(
    new Set([...first.options, ...second.options].map((x) => x.id)).size,
  ).toBe(22);
  const page = await suppliers.list(reader, { q: "lote", page: 2 });
  expect(page.suppliers).toHaveLength(2);
  expect(page.suppliers.map((x) => x.id)).toEqual(
    second.options.map((x) => x.id),
  );
  expect((await suppliers.list(reader, { q: "LOT_", page: 999 })).page).toBe(2);
  const literal = await create("100%_\\literal", "Símbolos");
  for (const q of ["%", "\\"])
    expect((await suppliers.search(reader, { q })).options).toMatchObject([
      { id: literal.id },
    ]);
  expect((await suppliers.search(reader, { q: "No existe" })).options).toEqual(
    [],
  );
});
it("rechaza entradas inválidas y una de dos ediciones concurrentes", async () => {
  await expect(suppliers.create(admin, { name: "" })).rejects.toHaveProperty(
    "code",
    "INVALID_INPUT",
  );
  await expect(
    suppliers.create(admin, { name: "Inválido", organizationId: otherId }),
  ).rejects.toHaveProperty("code", "INVALID_INPUT");
  await expect(suppliers.detail(admin, "inválido")).rejects.toHaveProperty(
    "code",
    "INVALID_INPUT",
  );
  const own = await create("CONCURRENT"),
    input = await request(own.id);
  const results = await Promise.allSettled([
    suppliers.update(admin, { ...input, name: "Primera" }),
    suppliers.update(admin, { ...input, name: "Segunda" }),
  ]);
  expect(results.filter((x) => x.status === "fulfilled")).toHaveLength(1);
  expect(results.find((x) => x.status === "rejected")).toMatchObject({
    reason: { code: "CONFLICT" },
  });
  await expect(suppliers.update(admin, input)).rejects.toHaveProperty(
    "code",
    "CONFLICT",
  );
  expect((await suppliers.detail(reader, own.id)).version).toBe(1);
});
