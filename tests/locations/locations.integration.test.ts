import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "vitest";
import { seedSystemRoles } from "../../prisma/role-seed";
import { grantUsersAdministrator } from "../../prisma/user-permissions";
import type { Principal } from "../../src/modules/auth/session-claims";
import { authenticationService } from "../../src/modules/auth/services/authentication";
import { locationsService } from "../../src/modules/locations/service";
import { sitesService } from "../../src/modules/sites/service";
import { isolatedDatabase } from "../helpers/postgres";

let fixture: Awaited<ReturnType<typeof isolatedDatabase>>;
let locations: ReturnType<typeof locationsService>;
let sites: ReturnType<typeof sitesService>;
let organizationId: string;
let foreignOrganizationId: string;
let admin: Principal;
let reader: Principal;
let plain: Principal;

beforeAll(async () => {
  fixture = await isolatedDatabase();
  const db = fixture.database;
  locations = locationsService(db);
  sites = sitesService(db);
  organizationId = (
    await db.organization.create({
      data: { name: "Principal", code: "PRINCIPAL" },
    })
  ).id;
  foreignOrganizationId = (
    await db.organization.create({ data: { name: "Ajena", code: "AJENA" } })
  ).id;
  const auth = authenticationService(db);
  async function account(name: string) {
    const user = await db.user.create({
      data: { name, email: `${name}@example.test`, organizationId },
    });
    const session = await auth.openSession(user.id);
    return { sub: user.id, sessionId: session.id };
  }
  admin = await account("admin");
  reader = await account("lector");
  plain = await account("base");
  await grantUsersAdministrator(db, admin.sub);
  await db.$transaction((tx) =>
    seedSystemRoles(tx, organizationId, ["VIEWER"]),
  );
  const role = await db.role.findUniqueOrThrow({
    where: { organizationId_code: { organizationId, code: "VIEWER" } },
  });
  await db.userRole.create({
    data: { organizationId, userId: reader.sub, roleId: role.id },
  });
}, 45000);

afterAll(async () => {
  await fixture?.close();
});

function fields(code: string, parentId: string | null = null) {
  return { name: code, code, type: "ROOM" as const, parentId };
}

function create(siteId: string, code: string, parentId: string | null = null) {
  return locations.create(admin, { siteId, ...fields(code, parentId) });
}

function write(
  id: string,
  code: string,
  parentId: string | null = null,
  status: "ACTIVE" | "INACTIVE" = "ACTIVE",
  version = 0,
) {
  return { id, ...fields(code, parentId), status, version };
}

it("aísla organizaciones y centros en lecturas, escrituras y restricciones SQL", async () => {
  const db = fixture.database;
  const own = await sites.create(admin, { name: "Centro A", code: "A" });
  const second = await sites.create(admin, { name: "Centro B", code: "B" });
  const foreign = await db.site.create({
    data: { name: "Otro", code: "A", organizationId: foreignOrganizationId },
  });
  const root = await create(own.id, " oficina ");
  const otherRoot = await create(second.id, "OFICINA");
  const foreignRoot = await db.location.create({
    data: {
      ...fields("OFICINA"),
      organizationId: foreignOrganizationId,
      siteId: foreign.id,
    },
  });

  await expect(
    locations.list(reader, { siteId: own.id }),
  ).resolves.toMatchObject({
    total: 1,
    locations: [{ id: root.id, code: "OFICINA" }],
  });
  await expect(locations.detail(reader, root.id)).resolves.toMatchObject({
    id: root.id,
  });
  await expect(
    locations.searchParents(reader, { siteId: own.id }),
  ).resolves.toMatchObject({ locations: [{ id: root.id }] });
  await expect(locations.list(plain, {})).rejects.toHaveProperty(
    "code",
    "FORBIDDEN",
  );
  await expect(
    locations.list({ sub: admin.sub, sessionId: randomUUID() }, {}),
  ).rejects.toHaveProperty("code", "UNAUTHENTICATED");
  await expect(
    locations.searchParents(plain, { siteId: own.id }),
  ).rejects.toHaveProperty("code", "FORBIDDEN");
  await expect(
    locations.create(reader, { siteId: own.id, ...fields("DENEGADO") }),
  ).rejects.toHaveProperty("code", "FORBIDDEN");
  await expect(
    locations.update(reader, write(root.id, "DENEGADO")),
  ).rejects.toHaveProperty("code", "FORBIDDEN");
  await expect(locations.detail(admin, foreignRoot.id)).rejects.toHaveProperty(
    "code",
    "NOT_FOUND",
  );
  await expect(
    locations.update(admin, write(foreignRoot.id, "AJENO")),
  ).rejects.toHaveProperty("code", "NOT_FOUND");
  await expect(
    locations.list(admin, { siteId: foreign.id }),
  ).rejects.toHaveProperty("code", "SITE_NOT_FOUND");
  await expect(
    locations.searchParents(admin, { siteId: foreign.id }),
  ).rejects.toHaveProperty("code", "SITE_NOT_FOUND");
  await expect(create(foreign.id, "AJENO")).rejects.toHaveProperty(
    "code",
    "SITE_NOT_FOUND",
  );
  await expect(create(own.id, "HIJO", foreignRoot.id)).rejects.toHaveProperty(
    "code",
    "INVALID_PARENT",
  );
  await expect(create(own.id, "HIJO", otherRoot.id)).rejects.toHaveProperty(
    "code",
    "INVALID_PARENT",
  );
  await expect(create(own.id, "OFICINA")).rejects.toHaveProperty(
    "code",
    "DUPLICATE_CODE",
  );
  await expect(
    db.location.create({
      data: { ...fields("FK_CENTRO"), organizationId, siteId: foreign.id },
    }),
  ).rejects.toHaveProperty("code", "P2003");
  await expect(
    db.location.create({
      data: {
        ...fields("FK_PADRE", otherRoot.id),
        organizationId,
        siteId: own.id,
      },
    }),
  ).rejects.toHaveProperty("code", "P2003");
  await expect(
    db.location.create({
      data: {
        ...fields("FK_AJENO", foreignRoot.id),
        organizationId,
        siteId: own.id,
      },
    }),
  ).rejects.toHaveProperty("code", "P2003");
});

it("admite varios niveles, protege estados y rechaza ciclos y ediciones obsoletas", async () => {
  const site = await sites.create(admin, {
    name: "Jerarquía",
    code: "JERARQUIA",
  });
  const a = await create(site.id, "RAIZ");
  const b = await create(site.id, "PISO", a.id);
  const c = await create(site.id, "SALA", b.id);
  const d = await create(site.id, "PUESTO", c.id);
  await expect(locations.detail(reader, d.id)).resolves.toMatchObject({
    parent: { id: c.id },
  });
  await expect(
    locations.update(admin, write(a.id, "RAIZ", a.id)),
  ).rejects.toHaveProperty("code", "CYCLE");
  await expect(
    locations.update(admin, write(a.id, "RAIZ", d.id)),
  ).rejects.toHaveProperty("code", "CYCLE");
  await expect(
    locations.update(admin, write(a.id, "RAIZ", null, "INACTIVE")),
  ).rejects.toHaveProperty("code", "ACTIVE_CHILDREN");
  const siteUpdate = {
    id: site.id,
    name: "Jerarquía",
    code: "JERARQUIA",
    status: "INACTIVE",
    version: 0,
  };
  await expect(sites.update(admin, siteUpdate)).rejects.toHaveProperty(
    "code",
    "ACTIVE_LOCATIONS",
  );
  for (const item of [
    write(d.id, "PUESTO", c.id, "INACTIVE"),
    write(c.id, "SALA", b.id, "INACTIVE"),
    write(b.id, "PISO", a.id, "INACTIVE"),
    write(a.id, "RAIZ", null, "INACTIVE"),
  ]) {
    await locations.update(admin, item);
  }
  await expect(
    locations.update(admin, write(d.id, "PUESTO", c.id)),
  ).rejects.toHaveProperty("code", "CONFLICT");
  await expect(
    locations.update(admin, write(d.id, "PUESTO", c.id, "ACTIVE", 1)),
  ).rejects.toHaveProperty("code", "INACTIVE_PARENT");
  await sites.update(admin, siteUpdate);
  await expect(
    locations.update(admin, write(a.id, "RAIZ", null, "ACTIVE", 1)),
  ).rejects.toHaveProperty("code", "INACTIVE_SITE");
  await expect(create(site.id, "NUEVA")).rejects.toHaveProperty(
    "code",
    "INACTIVE_SITE",
  );
  await expect(
    locations.list(reader, { siteId: site.id, status: "INACTIVE" }),
  ).resolves.toMatchObject({ total: 4 });
  await sites.update(admin, { ...siteUpdate, status: "ACTIVE", version: 1 });
  await locations.update(admin, write(a.id, "RAIZ", null, "ACTIVE", 1));
  await locations.update(admin, write(d.id, "PUESTO", a.id, "ACTIVE", 1));
  await expect(locations.detail(reader, d.id)).resolves.toMatchObject({
    status: "ACTIVE",
    parent: { id: a.id },
  });
});

it("serializa los movimientos de rama y la activación junto a la desactivación del centro", async () => {
  const site = await sites.create(admin, {
    name: "Concurrencia",
    code: "CARRERA",
  });
  const x = await create(site.id, "X");
  const y = await create(site.id, "Y");
  const moves = await Promise.allSettled([
    locations.update(admin, write(x.id, "X", y.id)),
    locations.update(admin, write(y.id, "Y", x.id)),
  ]);
  expect(moves.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
  expect(moves).toContainEqual(
    expect.objectContaining({
      status: "rejected",
      reason: expect.objectContaining({ code: "CYCLE" }),
    }),
  );

  const second = await sites.create(admin, {
    name: "Estados",
    code: "ESTADOS",
  });
  const z = await create(second.id, "Z");
  await locations.update(admin, write(z.id, "Z", null, "INACTIVE"));
  const activation = await Promise.allSettled([
    locations.update(admin, write(z.id, "Z", null, "ACTIVE", 1)),
    sites.update(admin, {
      id: second.id,
      name: "Estados",
      code: "ESTADOS",
      status: "INACTIVE",
      version: 0,
    }),
  ]);
  expect(
    activation.filter(({ status }) => status === "fulfilled"),
  ).toHaveLength(1);
  const observed = await locations.detail(reader, z.id);
  expect(observed.status).toBe(observed.site.status);
  const code =
    observed.status === "ACTIVE" ? "ACTIVE_LOCATIONS" : "INACTIVE_SITE";
  expect(activation).toContainEqual(
    expect.objectContaining({
      status: "rejected",
      reason: expect.objectContaining({ code }),
    }),
  );
});

it("pagina el catálogo y la selección de padres con búsqueda literal", async () => {
  const site = await sites.create(admin, {
    name: "Paginado",
    code: "PAGINADO",
  });
  const db = fixture.database;
  await db.location.createMany({
    data: Array.from({ length: 21 }, (_, index) => ({
      ...fields(`SERIE_${String(index).padStart(2, "0")}`),
      organizationId,
      siteId: site.id,
    })),
  });
  const similar = await create(site.id, "SERIEX20");
  const first = await locations.list(reader, { siteId: site.id, q: "serie_" });
  expect(first.total).toBe(21);
  expect(first.locations).toHaveLength(20);
  const parentPage = await locations.searchParents(reader, {
    siteId: site.id,
    locationId: similar.id,
    q: "serie_",
    page: 2,
  });
  expect(parentPage).toMatchObject({
    locations: [{ code: "SERIE_20" }],
    hasNextPage: false,
  });
});

it("pagina ramas por centro y devuelve la ruta completa de ubicaciones homónimas", async () => {
  const db = fixture.database;
  const site = await sites.create(admin, { name: "Árbol", code: "ARBOL" });
  const root = await create(site.id, "EDIFICIO");
  const floor = await create(site.id, "PISO", root.id);
  const room = await create(site.id, "SALA", floor.id);
  const desk = await create(site.id, "PUESTO_A", room.id);
  const other = await create(site.id, "EDIFICIO_B");
  const otherDesk = await create(site.id, "PUESTO_B", other.id);
  await db.location.updateMany({
    where: { id: { in: [desk.id, otherDesk.id] } },
    data: { name: "Puesto" },
  });
  await db.location.createMany({
    data: Array.from({ length: 20 }, (_, index) => ({
      ...fields(`ANEXO_${String(index).padStart(2, "0")}`, root.id),
      organizationId,
      siteId: site.id,
    })),
  });
  const inactive = await create(site.id, "ARCHIVO", other.id);
  await locations.update(
    admin,
    write(inactive.id, "ARCHIVO", other.id, "INACTIVE"),
  );

  const request = { siteId: site.id, mode: "browse" };
  await expect(
    locations.branch(reader, { ...request, parentId: null }),
  ).resolves.toMatchObject({
    hasNextPage: false,
    nodes: [
      { id: root.id, hasChildren: true },
      { id: other.id, hasChildren: true },
    ],
  });
  const first = await locations.branch(reader, {
    ...request,
    parentId: root.id,
  });
  expect(first.nodes).toHaveLength(20);
  expect(first.hasNextPage).toBe(true);
  await expect(
    locations.branch(reader, { ...request, parentId: root.id, page: 2 }),
  ).resolves.toMatchObject({
    nodes: [{ id: floor.id, hasChildren: true }],
    hasNextPage: false,
  });
  await expect(
    locations.branch(reader, { ...request, parentId: room.id }),
  ).resolves.toMatchObject({
    nodes: [{ id: desk.id, hasChildren: false }],
  });
  await expect(
    locations.branch(reader, { ...request, parentId: other.id }),
  ).resolves.toMatchObject({
    nodes: [{ id: inactive.id, status: "INACTIVE" }, { id: otherDesk.id }],
  });

  const options = await locations.searchParents(reader, {
    siteId: site.id,
    q: "Puesto",
  });
  expect(options.locations.map(({ path }) => path.map(({ id }) => id))).toEqual(
    expect.arrayContaining([
      [root.id, floor.id, room.id, desk.id],
      [other.id, otherDesk.id],
    ]),
  );
  await expect(locations.detail(reader, desk.id)).resolves.toMatchObject({
    path: [{ id: root.id }, { id: floor.id }, { id: room.id }, { id: desk.id }],
  });

  const select = { ...request, mode: "select", locationId: root.id };
  await expect(
    locations.branch(reader, { ...select, parentId: null }),
  ).resolves.toMatchObject({
    nodes: [{ id: other.id, hasChildren: true }],
  });
  await expect(
    locations.branch(reader, {
      ...select,
      locationId: otherDesk.id,
      parentId: null,
    }),
  ).resolves.toMatchObject({
    nodes: [
      { id: root.id, hasChildren: true },
      { id: other.id, hasChildren: false },
    ],
  });
  for (const parentId of [root.id, room.id, inactive.id]) {
    await expect(
      locations.branch(reader, { ...select, parentId }),
    ).rejects.toHaveProperty("code", "NOT_FOUND");
  }
  await expect(
    locations.searchParents(reader, {
      siteId: site.id,
      q: "Puesto",
      locationId: root.id,
    }),
  ).resolves.toMatchObject({
    locations: [
      { id: otherDesk.id, path: [{ id: other.id }, { id: otherDesk.id }] },
    ],
  });
  await expect(
    locations.branch(plain, { ...request, parentId: null }),
  ).rejects.toHaveProperty("code", "FORBIDDEN");
  const otherSite = await sites.create(admin, {
    name: "Árbol separado",
    code: "ARBOL_B",
  });
  await expect(
    locations.branch(reader, {
      ...request,
      siteId: otherSite.id,
      parentId: room.id,
    }),
  ).rejects.toHaveProperty("code", "NOT_FOUND");
  const foreign = await db.site.create({
    data: {
      name: "Ajeno",
      code: "ARBOL_AJENO",
      organizationId: foreignOrganizationId,
    },
  });
  await expect(
    locations.branch(reader, {
      ...request,
      siteId: foreign.id,
      parentId: null,
    }),
  ).rejects.toHaveProperty("code", "SITE_NOT_FOUND");
});
