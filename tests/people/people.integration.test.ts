import { afterAll, beforeAll, expect, it } from "vitest";
import { grantUsersAdministrator } from "../../prisma/user-permissions";
import type { Principal } from "../../src/modules/auth/session-claims";
import { authenticationService } from "../../src/modules/auth/services/authentication";
import { peopleService } from "../../src/modules/people/service";
import { isolatedDatabase } from "../helpers/postgres";

let fixture: Awaited<ReturnType<typeof isolatedDatabase>>;
let people: ReturnType<typeof peopleService>;
let admin: Principal;
let reader: Principal;
let plain: Principal;
let ownId: string;
let otherId: string;

beforeAll(async () => {
  fixture = await isolatedDatabase();
  const db = fixture.database;
  people = peopleService(db);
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
    where: { code: "person.view" },
  });
  const role = await db.role.create({
    data: {
      organizationId: ownId,
      name: "Consulta de categorías",
      code: "PERSON_VIEWER",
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

function create(employeeNumber: string, firstName = "Ana", lastName = "Pérez") {
  return people.create(admin, {
    employeeNumber,
    firstName,
    lastName,
    email: "",
    phone: "",
    position: "",
    department: "",
  });
}
async function request(id: string, status = "ACTIVE") {
  const { firstName, lastName, version } = await people.detail(admin, id);
  return { id, firstName, lastName, version, status };
}
it("aplica permisos, aislamiento y vínculos de la misma organización", async () => {
  const db = fixture.database;
  const own = await create("EMP_1");
  const foreign = await db.person.create({
    data: { organizationId: otherId, firstName: "Otra", lastName: "Persona" },
  });
  expect((await people.list(reader, { q: "Ana Pérez" })).people).toMatchObject([
    { id: own.id, email: null, phone: null, employeeNumber: "EMP_1" },
  ]);
  await expect(
    people.list({ ...admin, sessionId: crypto.randomUUID() }, {}),
  ).rejects.toHaveProperty("code", "UNAUTHENTICATED");
  for (const work of [
    () => people.list(plain, {}),
    () => people.search(plain, {}),
    () => people.select(plain, own.id),
    () => people.detail(plain, own.id),
    () => people.create(reader, { firstName: "X", lastName: "Y" }),
    async () => people.update(reader, await request(own.id)),
  ])
    await expect(work()).rejects.toHaveProperty("code", "FORBIDDEN");
  for (const work of [
    () => people.detail(admin, foreign.id),
    () => people.select(admin, foreign.id),
    () =>
      people.update(admin, {
        id: foreign.id,
        firstName: "X",
        lastName: "Y",
        version: 0,
        status: "ACTIVE",
      }),
  ])
    await expect(work()).rejects.toHaveProperty("code", "NOT_FOUND");
  expect((await people.search(reader, { q: "Otra" })).options).toEqual([]);
  await expect(
    db.user.update({
      where: { id: admin.sub },
      data: { personId: foreign.id },
    }),
  ).rejects.toHaveProperty("code", "P2003");
  await db.user.update({
    where: { id: admin.sub },
    data: { personId: own.id },
  });
  expect(
    (await db.user.findUniqueOrThrow({ where: { id: reader.sub } })).personId,
  ).toBeNull();
});
it("conserva cuentas y sesiones al desactivar y revalida la selección", async () => {
  const own = await create("EMP_2");
  await fixture.database.user.update({
    where: { id: reader.sub },
    data: { personId: own.id },
  });
  const before = await fixture.database.user.findUniqueOrThrow({
    where: { id: reader.sub },
    include: { sessions: true },
  });
  expect(await people.select(reader, own.id)).toEqual({ id: own.id });
  const options = await people.search(reader, { q: "EMP_2" });
  expect(Object.keys(options.options[0]).sort()).toEqual([
    "employeeNumber",
    "firstName",
    "id",
    "lastName",
  ]);
  await people.update(admin, await request(own.id, "INACTIVE"));
  await expect(people.select(reader, own.id)).rejects.toHaveProperty(
    "code",
    "INACTIVE",
  );
  expect((await people.search(reader, { q: "EMP_2" })).options).toEqual([]);
  expect(
    await fixture.database.user.findUniqueOrThrow({
      where: { id: reader.sub },
      include: { sessions: true },
    }),
  ).toEqual(before);
  expect(
    (await people.list(reader, { status: "INACTIVE" })).people,
  ).toMatchObject([{ id: own.id }]);
  await people.update(admin, await request(own.id));
  expect(await people.select(reader, own.id)).toEqual({ id: own.id });
});
it("admite homónimos, pagina y busca texto literal y nombre completo", async () => {
  await fixture.database.person.createMany({
    data: Array.from({ length: 22 }, (_, i) => ({
      organizationId: ownId,
      firstName: "Lote",
      lastName: "Persona",
      employeeNumber: `LOT_${i}`,
    })),
  });
  const first = await people.search(reader, { q: "LOT_" });
  const second = await people.search(reader, { q: "LOT_", page: 2 });
  expect(first.options).toHaveLength(20);
  expect(first.hasNext).toBe(true);
  expect(second.options).toHaveLength(2);
  expect(second.hasNext).toBe(false);
  expect(
    (await people.list(reader, { q: "Lote Persona", page: 2 })).people,
  ).toHaveLength(2);
  expect((await people.search(reader, { q: "%" })).options).toEqual([]);
  expect(
    (await people.search(reader, { q: "_" })).options.length,
  ).toBeGreaterThan(0);
});
it("rechaza entradas inválidas y ediciones concurrentes obsoletas", async () => {
  await expect(
    people.create(admin, { firstName: "", lastName: "Pérez" }),
  ).rejects.toHaveProperty("code", "INVALID_INPUT");
  await expect(
    people.create(admin, {
      firstName: "Ana",
      lastName: "Pérez",
      organizationId: otherId,
    }),
  ).rejects.toHaveProperty("code", "INVALID_INPUT");
  const own = await create("EMP_3");
  const data = await request(own.id);
  const results = await Promise.allSettled([
    people.update(admin, data),
    people.update(admin, data),
  ]);
  expect(results.filter((x) => x.status === "fulfilled")).toHaveLength(1);
  expect(results.find((x) => x.status === "rejected")).toMatchObject({
    reason: { code: "CONFLICT" },
  });
});
