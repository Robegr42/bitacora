import { afterAll, beforeAll, expect, it } from "vitest";
import { grantUsersAdministrator } from "../../prisma/user-permissions";
import type { Principal } from "../../src/modules/auth/session-claims";
import { authenticationService } from "../../src/modules/auth/services/authentication";
import { categoriesService } from "../../src/modules/categories/service";
import { isolatedDatabase } from "../helpers/postgres";

let fixture: Awaited<ReturnType<typeof isolatedDatabase>>;
let categories: ReturnType<typeof categoriesService>;
let admin: Principal;
let reader: Principal;
let plain: Principal;
let ownId: string;
let otherId: string;

beforeAll(async () => {
  fixture = await isolatedDatabase();
  const db = fixture.database;
  categories = categoriesService(db);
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
    where: { code: "category.view" },
  });
  const role = await db.role.create({
    data: {
      organizationId: ownId,
      name: "Consulta de categorías",
      code: "CATEGORY_VIEWER",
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

function create(code: string, parentId: string | null = null) {
  return categories.create(admin, { code, name: code, parentId });
}

async function update(id: string, parentId: string | null, status = "ACTIVE") {
  const { code, name, version } = await categories.detail(admin, id);
  return categories.update(admin, {
    id,
    code,
    name,
    parentId,
    version,
    status,
  });
}

it("aísla el catálogo y sus vínculos por organización y aplica los permisos", async () => {
  const db = fixture.database;
  const own = await create(" compartida ");
  const foreign = await db.assetCategory.create({
    data: { organizationId: otherId, name: "Ajena", code: "COMPARTIDA" },
  });
  expect(
    (await categories.list(reader, { q: "compartida" })).categories,
  ).toMatchObject([{ id: own.id, code: "COMPARTIDA", parent: null }]);
  expect(
    (await categories.searchParents(reader, { q: "compartida" })).options,
  ).toMatchObject([{ id: own.id }]);
  await expect(
    categories.list({ ...admin, sessionId: crypto.randomUUID() }, {}),
  ).rejects.toHaveProperty("code", "UNAUTHENTICATED");
  await expect(categories.list(plain, {})).rejects.toHaveProperty(
    "code",
    "FORBIDDEN",
  );
  await expect(
    categories.create(reader, {
      name: "Consulta",
      code: "CONSULTA",
      parentId: null,
    }),
  ).rejects.toHaveProperty("code", "FORBIDDEN");
  await expect(
    categories.update(reader, {
      id: own.id,
      name: "Cambiada",
      code: "COMPARTIDA",
      parentId: null,
      status: "ACTIVE",
      version: 0,
    }),
  ).rejects.toHaveProperty("code", "FORBIDDEN");
  await expect(categories.detail(admin, foreign.id)).rejects.toHaveProperty(
    "code",
    "NOT_FOUND",
  );
  await expect(
    categories.searchParents(admin, { categoryId: foreign.id }),
  ).rejects.toHaveProperty("code", "NOT_FOUND");
  await expect(create("COMPARTIDA")).rejects.toHaveProperty(
    "code",
    "DUPLICATE_CODE",
  );
  await expect(create("CRUZADA", foreign.id)).rejects.toHaveProperty(
    "code",
    "INVALID_PARENT",
  );
  await expect(update(own.id, foreign.id)).rejects.toHaveProperty(
    "code",
    "INVALID_PARENT",
  );
  await expect(
    db.assetCategory.update({
      where: { id: own.id },
      data: { parentId: foreign.id },
    }),
  ).rejects.toHaveProperty("code", "P2003");
});

it("rechaza ciclos y conserva las ramas al desactivar y reactivar fichas", async () => {
  const root = await create("RAIZ");
  const child = await create("SUB", root.id);
  const leaf = await create("HOJA", child.id);
  await expect(update(root.id, root.id)).rejects.toHaveProperty(
    "code",
    "CYCLE",
  );
  await expect(update(root.id, leaf.id)).rejects.toHaveProperty(
    "code",
    "CYCLE",
  );
  const options = await categories.searchParents(reader, {
    categoryId: root.id,
  });
  expect(
    options.options.every(
      ({ id }) => ![root.id, child.id, leaf.id].includes(id),
    ),
  ).toBe(true);
  await expect(update(root.id, null, "INACTIVE")).rejects.toHaveProperty(
    "code",
    "ACTIVE_CHILDREN",
  );
  await update(leaf.id, child.id, "INACTIVE");
  await update(child.id, root.id, "INACTIVE");
  await update(root.id, null, "INACTIVE");
  await expect(create("BAJO_INACTIVA", child.id)).rejects.toHaveProperty(
    "code",
    "INACTIVE_PARENT",
  );
  await expect(update(child.id, root.id)).rejects.toHaveProperty(
    "code",
    "INACTIVE_PARENT",
  );
  expect(await categories.detail(reader, leaf.id)).toMatchObject({
    status: "INACTIVE",
    parent: { id: child.id },
  });
  await update(root.id, null);
  await update(child.id, root.id);
});

it("pagina el listado y las opciones de padre con búsqueda literal", async () => {
  await fixture.database.assetCategory.createMany({
    data: Array.from({ length: 22 }, (_, index) => ({
      organizationId: ownId,
      name: `Lote ${String(index).padStart(2, "0")}`,
      code: `LOT_${index}`,
    })),
  });
  const first = await categories.searchParents(reader, { q: "LOT_" });
  const second = await categories.searchParents(reader, { q: "LOT_", page: 2 });
  expect(first).toMatchObject({ hasNext: true, page: 1 });
  expect(first.options).toHaveLength(20);
  expect(second).toMatchObject({ hasNext: false, page: 2 });
  expect(second.options).toHaveLength(2);
  expect(
    (await categories.list(reader, { q: "LOT_", page: 2 })).categories,
  ).toEqual(
    expect.arrayContaining(
      second.options.map((option) => expect.objectContaining(option)),
    ),
  );
  expect((await categories.searchParents(reader, { q: "%" })).options).toEqual(
    [],
  );
});

it("serializa cambios de padre y rechaza escrituras con una versión obsoleta", async () => {
  const a = await create("RAMA_A");
  const b = await create("RAMA_B");
  const result = await Promise.allSettled([
    update(a.id, b.id),
    update(b.id, a.id),
  ]);
  expect(result.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
  expect(result.find(({ status }) => status === "rejected")).toMatchObject({
    reason: { code: "CYCLE" },
  });
  const request = {
    id: a.id,
    name: "Edición",
    code: "RAMA_A",
    status: "ACTIVE",
    parentId: null,
    version: (await categories.detail(admin, a.id)).version,
  };
  const updates = await Promise.allSettled([
    categories.update(admin, request),
    categories.update(admin, request),
  ]);
  expect(updates.filter(({ status }) => status === "fulfilled")).toHaveLength(
    1,
  );
  expect(updates.find(({ status }) => status === "rejected")).toMatchObject({
    reason: { code: "CONFLICT" },
  });
});
