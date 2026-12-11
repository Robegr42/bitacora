import { afterAll, beforeAll, expect, it } from "vitest";
import { grantUsersAdministrator } from "../../prisma/user-permissions";
import { seedSystemRoles } from "../../prisma/role-seed";
import type { Principal } from "../../src/modules/auth/session-claims";
import { authenticationService } from "../../src/modules/auth/services/authentication";
import { sitesService } from "../../src/modules/sites/service";
import { isolatedDatabase } from "../helpers/postgres";

let fixture: Awaited<ReturnType<typeof isolatedDatabase>>;
let service: ReturnType<typeof sitesService>;
let admin: Principal;
let reader: Principal;
let plain: Principal;
let ownOrganization: string;
let otherOrganization: string;

beforeAll(async () => {
  fixture = await isolatedDatabase();
  const db = fixture.database;
  service = sitesService(db);
  const auth = authenticationService(db);
  const [own, other] = await Promise.all([
    db.organization.create({ data: { name: "Primera", code: "FIRST" } }),
    db.organization.create({ data: { name: "Segunda", code: "SECOND" } }),
  ]);
  ownOrganization = own.id;
  otherOrganization = other.id;
  async function account(name: string) {
    const user = await db.user.create({
      data: { name, email: `${name}@example.test`, organizationId: own.id },
    });
    const session = await auth.openSession(user.id);
    return { sub: user.id, sessionId: session.id };
  }
  admin = await account("admin");
  reader = await account("consulta");
  plain = await account("base");
  await grantUsersAdministrator(db, admin.sub);
  await db.$transaction((tx) => seedSystemRoles(tx, own.id, ["VIEWER"]));
  const viewerRole = await db.role.findUniqueOrThrow({
    where: { organizationId_code: { organizationId: own.id, code: "VIEWER" } },
  });
  await db.userRole.create({
    data: { organizationId: own.id, userId: reader.sub, roleId: viewerRole.id },
  });
}, 45000);

afterAll(async () => {
  await fixture?.close();
});

it("acota consultas, selección y escritura a la organización y a los permisos vigentes", async () => {
  const db = fixture.database;
  const foreign = await db.site.create({
    data: {
      name: "Centro ajeno",
      code: "COMPARTIDO",
      organizationId: otherOrganization,
    },
  });
  const own = await service.create(admin, {
    name: "Centro local",
    code: " compartido ",
  });
  const update = {
    id: own.id,
    name: "Centro editado",
    code: "COMPARTIDO",
    status: "ACTIVE",
    version: 0,
  };
  expect((await service.list(reader, { q: "compartido" })).sites).toEqual([
    { id: own.id, name: "Centro local", code: "COMPARTIDO", status: "ACTIVE" },
  ]);
  await expect(service.detail(reader, own.id)).resolves.toMatchObject({
    address: null,
  });
  await expect(service.select(reader, own.id)).resolves.toEqual({
    id: own.id,
    name: "Centro local",
    code: "COMPARTIDO",
  });
  for (const request of [
    () => service.list(plain, {}),
    () => service.create(reader, { name: "Otro", code: "OTRO" }),
    () => service.update(reader, update),
    () => service.select(plain, own.id),
  ])
    await expect(request()).rejects.toHaveProperty("code", "FORBIDDEN");
  await expect(service.detail(admin, foreign.id)).rejects.toHaveProperty(
    "code",
    "NOT_FOUND",
  );
  await expect(service.select(admin, foreign.id)).rejects.toHaveProperty(
    "code",
    "NOT_SELECTABLE",
  );
  await expect(
    service.update(admin, { ...update, id: foreign.id }),
  ).rejects.toHaveProperty("code", "NOT_FOUND");
  await expect(
    service.create(admin, {
      name: "Ajeno",
      code: "AJENO",
      organizationId: otherOrganization,
    }),
  ).rejects.toHaveProperty("code", "INVALID_INPUT");
  await expect(
    db.site.findUnique({ where: { id: foreign.id } }),
  ).resolves.toEqual(foreign);
});

it("normaliza códigos, conserva centros inactivos y rechaza cambios obsoletos", async () => {
  const [a, b] = await Promise.allSettled([
    service.create(admin, { name: "Centro A", code: " sede_1 " }),
    service.create(admin, { name: "Centro B", code: "SEDE_1" }),
  ]);
  const saved = a.status === "fulfilled" ? a : b;
  const duplicate = a.status === "rejected" ? a : b;
  expect(saved.status).toBe("fulfilled");
  expect(duplicate).toMatchObject({
    status: "rejected",
    reason: { code: "DUPLICATE_CODE" },
  });
  if (saved.status !== "fulfilled") throw saved.reason;
  const data = {
    id: saved.value.id,
    name: "Centro remodelado",
    code: "SEDE_1",
    address: " Avenida 10 ",
    status: "INACTIVE",
    version: 0,
  };
  await service.update(admin, data);
  expect(await service.detail(reader, data.id)).toEqual({
    ...data,
    address: "Avenida 10",
    version: 1,
  });
  await expect(service.select(reader, data.id)).rejects.toHaveProperty(
    "code",
    "NOT_SELECTABLE",
  );
  await expect(
    service.update(admin, { ...data, name: "Edición antigua" }),
  ).rejects.toHaveProperty("code", "CONFLICT");
  await service.update(admin, { ...data, status: "ACTIVE", version: 1 });
  await expect(service.select(reader, data.id)).resolves.toMatchObject({
    id: data.id,
  });
  await expect(
    service.create(admin, { name: "Código inválido", code: "sin espacios" }),
  ).rejects.toHaveProperty("code", "INVALID_INPUT");
});

it("pagina y filtra los centros en PostgreSQL", async () => {
  const db = fixture.database;
  await db.site.createMany({
    data: Array.from({ length: 21 }, (_, index) => ({
      organizationId: ownOrganization,
      name: `Serie ${String(index).padStart(2, "0")}`,
      code: `SERIE_${index}`,
      status: index === 20 ? "INACTIVE" : "ACTIVE",
    })),
  });
  await db.site.create({
    data: {
      organizationId: ownOrganization,
      name: "Similar",
      code: "SERIEX20",
    },
  });
  const first = await service.list(reader, { q: "Serie_" });
  const second = await service.list(reader, { q: "Serie_", page: 2 });
  expect(first.total).toBe(21);
  expect(first.sites).toHaveLength(20);
  expect(second.sites.map(({ code }) => code)).toEqual(["SERIE_20"]);
  expect(
    (await service.list(reader, { q: "serie_", status: "ACTIVE" })).total,
  ).toBe(20);
});
