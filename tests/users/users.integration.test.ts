import { beforeAll, afterAll, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { isolatedDatabase } from "../helpers/postgres";
import { grantUsersAdministrator } from "../../prisma/user-permissions";
import { usersService } from "../../src/modules/users/services/users";
import { authenticationService } from "../../src/modules/auth/services/authentication";
import { hashPassword } from "../../src/modules/auth/services/password";
import type { Principal } from "../../src/modules/auth/session-claims";
import { authorize } from "../../src/modules/permissions/service";
import { rolesService } from "../../src/modules/roles/service";

let fixture: Awaited<ReturnType<typeof isolatedDatabase>>;
let service: ReturnType<typeof usersService>;
let auth: ReturnType<typeof authenticationService>;
let admin: Principal,
  viewer: Principal,
  plain: Principal,
  foreignAdmin: Principal;
let organizationId: string,
  foreignOrganizationId: string,
  targetId: string,
  foreignId: string;
const password = "integration-password-not-a-real-secret";

beforeAll(async () => {
  fixture = await isolatedDatabase();
  const db = fixture.database;
  service = usersService(db);
  auth = authenticationService(db);
  const first = await db.organization.create({
    data: { name: "Primera", code: "FIRST" },
  });
  const second = await db.organization.create({
    data: { name: "Segunda", code: "SECOND" },
  });
  organizationId = first.id;
  foreignOrganizationId = second.id;
  const hash = await hashPassword(password);
  async function account(email: string, org = organizationId) {
    const user = await db.user.create({
      data: {
        organizationId: org,
        name: email,
        email,
        credential: { create: { passwordHash: hash } },
      },
    });
    const session = await auth.openSession(user.id);
    return { sub: user.id, sessionId: session.id };
  }
  admin = await account("admin@example.test");
  viewer = await account("viewer@example.test");
  plain = await account("plain@example.test");
  const target = await account("target@example.test");
  targetId = target.sub;
  foreignAdmin = await account("foreign@example.test", second.id);
  foreignId = foreignAdmin.sub;
  await grantUsersAdministrator(db, admin.sub);
  await grantUsersAdministrator(db, foreignAdmin.sub);
  const permission = await db.permission.findUniqueOrThrow({
    where: { code: "user.view" },
  });
  const role = await db.role.create({
    data: {
      organizationId,
      code: "VIEWER",
      name: "Consulta",
      permissions: { create: { permissionId: permission.id } },
    },
  });
  await db.userRole.create({
    data: { organizationId, userId: viewer.sub, roleId: role.id },
  });
}, 45000);
afterAll(async () => {
  await fixture?.close();
});

it("aplica la matriz anónimo/sin permisos/consulta/admin a cada caso de uso", async () => {
  for (const principal of [
    { sub: crypto.randomUUID(), sessionId: crypto.randomUUID() },
    plain,
  ]) {
    await expect(service.list(principal, {})).rejects.toHaveProperty(
      "code",
      principal === plain ? "FORBIDDEN" : "UNAUTHENTICATED",
    );
    await expect(service.detail(principal, targetId)).rejects.toThrow();
    await expect(
      service.create(principal, {
        name: "No permitido",
        email: "no@example.test",
      }),
    ).rejects.toThrow();
    await expect(
      service.update(principal, {
        id: targetId,
        version: 0,
        name: "No",
        email: "target@example.test",
      }),
    ).rejects.toThrow();
    await expect(
      service.setStatus(principal, {
        id: targetId,
        version: 0,
        status: "INACTIVE",
      }),
    ).rejects.toThrow();
  }
  expect((await service.list(viewer, {})).total).toBe(4);
  expect((await service.detail(viewer, targetId)).id).toBe(targetId);
  for (const operation of [
    () => service.create(viewer, { name: "No", email: "no@example.test" }),
    () =>
      service.update(viewer, {
        id: targetId,
        version: 0,
        name: "No",
        email: "target@example.test",
      }),
    () =>
      service.setStatus(viewer, {
        id: targetId,
        version: 0,
        status: "INACTIVE",
      }),
  ])
    await expect(operation()).rejects.toHaveProperty("code", "FORBIDDEN");
  const created = await service.create(admin, {
    name: "Nuevo",
    email: " NEW@EXAMPLE.TEST ",
  });
  expect(created.email).toBe("new@example.test");
  expect(created.hasCredentials).toBe(false);
  expect(created).not.toHaveProperty("organizationId");
  expect(created).not.toHaveProperty("passwordHash");
});

it("aísla IDs de otra organización y no admite scopes ni roles del cliente", async () => {
  for (const id of [foreignId, crypto.randomUUID()]) {
    await expect(service.detail(admin, id)).rejects.toHaveProperty(
      "code",
      "NOT_FOUND",
    );
    await expect(
      service.update(admin, {
        id,
        version: 0,
        name: "Intruso",
        email: "intruso@example.test",
      }),
    ).rejects.toHaveProperty("code", "NOT_FOUND");
    await expect(
      service.setStatus(admin, { id, version: 0, status: "INACTIVE" }),
    ).rejects.toHaveProperty("code", "NOT_FOUND");
  }
  expect((await service.list(admin, { q: "foreign" })).total).toBe(0);
  await expect(
    service.create(admin, {
      name: "Inyección",
      email: "payload@example.test",
      organizationId: foreignOrganizationId,
      roles: ["ADMIN"],
    }),
  ).rejects.toHaveProperty("code", "INVALID_INPUT");
  const foreignRole = await fixture.database.role.findFirstOrThrow({
    where: { organizationId: foreignOrganizationId },
  });
  await expect(
    fixture.database.userRole.create({
      data: { organizationId, userId: plain.sub, roleId: foreignRole.id },
    }),
  ).rejects.toMatchObject({ code: "P2003" });
});

it("pagina, busca y filtra en PostgreSQL sin mezclar organizaciones", async () => {
  await fixture.database.user.createMany({
    data: Array.from({ length: 25 }, (_, i) => ({
      organizationId,
      name: `Page ${String(i).padStart(2, "0")}`,
      email: `page${i}@example.test`,
      status: i === 24 ? ("INACTIVE" as const) : ("ACTIVE" as const),
    })),
  });
  const first = await service.list(admin, { q: "Page", page: 1 });
  const second = await service.list(admin, { q: "Page", page: 2 });
  expect(first.users).toHaveLength(20);
  expect(second.users).toHaveLength(5);
  expect(first.total).toBe(25);
  expect(
    new Set([...first.users, ...second.users].map((user) => user.id)).size,
  ).toBe(25);
  expect(
    (await service.list(admin, { q: "Page", status: "INACTIVE" })).total,
  ).toBe(1);
});

it("conserva credenciales al editar correo, revoca sesiones y rechaza ediciones obsoletas", async () => {
  const target = await service.detail(admin, targetId);
  const oldHash = await fixture.database.passwordCredential.findUniqueOrThrow({
    where: { userId: targetId },
  });
  const session = await auth.openSession(targetId);
  const updated = await service.update(admin, {
    id: targetId,
    version: target.version,
    name: "Nombre actualizado",
    email: "changed@example.test",
  });
  expect(updated.user.name).toBe("Nombre actualizado");
  expect(updated.user.version).toBe(target.version + 1);
  expect(
    await auth.identity({ sub: targetId, sessionId: session.id }),
  ).toBeNull();
  expect(
    (await auth.authenticate({ email: "changed@example.test", password }))?.id,
  ).toBe(targetId);
  expect(
    await fixture.database.passwordCredential.findUniqueOrThrow({
      where: { userId: targetId },
    }),
  ).toEqual(oldHash);
  await expect(
    service.update(admin, {
      id: targetId,
      version: target.version,
      name: "Obsoleto",
      email: "changed@example.test",
    }),
  ).rejects.toHaveProperty("code", "CONFLICT");
  await expect(
    service.create(admin, { name: "Duplicado", email: "CHANGED@EXAMPLE.TEST" }),
  ).rejects.toHaveProperty("code", "SAVE_FAILED");
});

it("desactivar revoca todas las sesiones y reactivar exige iniciar sesión de nuevo", async () => {
  const user = await service.detail(admin, targetId);
  const pendingLogin = await auth.authenticate({ email: user.email, password });
  const session = await auth.openSession(targetId);
  const inactive = await service.setStatus(admin, {
    id: targetId,
    version: user.version,
    status: "INACTIVE",
  });
  expect(
    await auth.identity({ sub: targetId, sessionId: session.id }),
  ).toBeNull();
  expect(
    await auth.authenticate({ email: "changed@example.test", password }),
  ).toBeNull();
  await service.setStatus(admin, {
    id: targetId,
    version: inactive.version,
    status: "ACTIVE",
  });
  await expect(
    auth.openSession(targetId, pendingLogin!.version),
  ).rejects.toThrow();
  expect(
    await auth.identity({ sub: targetId, sessionId: session.id }),
  ).toBeNull();
  const fresh = await auth.openSession(targetId);
  expect(
    (await auth.identity({ sub: targetId, sessionId: fresh.id }))?.id,
  ).toBe(targetId);
});

it("revierte estado y versión si falla la revocación dentro de la transacción", async () => {
  const user = await service.detail(admin, targetId);
  const session = await auth.openSession(targetId);
  await fixture.database
    .$executeRaw`CREATE FUNCTION fail_test_revocation() RETURNS TRIGGER AS $$ BEGIN RAISE EXCEPTION 'controlled test failure'; END; $$ LANGUAGE plpgsql`;
  await fixture.database
    .$executeRaw`CREATE TRIGGER fail_test_revocation BEFORE UPDATE ON "AuthSession" FOR EACH ROW EXECUTE FUNCTION fail_test_revocation()`;
  try {
    await expect(
      service.setStatus(admin, {
        id: targetId,
        version: user.version,
        status: "INACTIVE",
      }),
    ).rejects.toThrow();
    expect(await service.detail(admin, targetId)).toEqual(user);
    expect(
      (await auth.identity({ sub: targetId, sessionId: session.id }))?.id,
    ).toBe(targetId);
  } finally {
    await fixture.database
      .$executeRaw`DROP TRIGGER fail_test_revocation ON "AuthSession"`;
    await fixture.database.$executeRaw`DROP FUNCTION fail_test_revocation()`;
  }
});

it("relee estado, permisos y revocación de la sesión para entradas directas", async () => {
  await fixture.database.userRole.deleteMany({ where: { userId: viewer.sub } });
  await expect(service.list(viewer, {})).rejects.toHaveProperty(
    "code",
    "FORBIDDEN",
  );
  await fixture.database.organization.update({
    where: { id: foreignOrganizationId },
    data: { status: "INACTIVE" },
  });
  await expect(service.list(foreignAdmin, {})).rejects.toHaveProperty(
    "code",
    "UNAUTHENTICATED",
  );
  await fixture.database.organization.update({
    where: { id: foreignOrganizationId },
    data: { status: "ACTIVE" },
  });
  await auth.revoke(foreignAdmin);
  await expect(service.list(foreignAdmin, {})).rejects.toHaveProperty(
    "code",
    "UNAUTHENTICATED",
  );
});

it("autoriza con la organización y los permisos de la sesión persistida", async () => {
  const db = fixture.database;
  const context = await authorize(
    db,
    {
      ...admin,
      organizationId: foreignOrganizationId,
      organization: { name: "Segunda", code: "SECOND" },
      permissions: [],
    },
    "user.view",
    "role.manage",
  );
  expect(context).toMatchObject({
    userId: admin.sub,
    organizationId,
    organization: { name: "Primera", code: "FIRST" },
  });
  const otherSession = await auth.openSession(foreignAdmin.sub);
  await expect(
    authorize(
      db,
      { sub: foreignAdmin.sub, sessionId: otherSession.id },
      "user.view",
    ),
  ).resolves.toMatchObject({
    organizationId: foreignOrganizationId,
    organization: { name: "Segunda", code: "SECOND" },
  });
  await expect(
    authorize(db, { ...plain, sessionId: admin.sessionId }, "user.view"),
  ).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
  await expect(
    authorize(db, { ...plain, permissions: ["user.manage"] }, "user.manage"),
  ).rejects.toMatchObject({ code: "FORBIDDEN" });

  const session = await auth.openSession(admin.sub);
  await db.authSession.update({
    where: { id: session.id },
    data: { expiresAt: new Date(Date.now() - 1000) },
  });
  await expect(
    authorize(db, { sub: admin.sub, sessionId: session.id }, "user.view"),
  ).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
});

it("bloquea autodesactivación y conserva un administrador bajo concurrencia", async () => {
  const self = await service.detail(admin, admin.sub);
  await expect(
    service.setStatus(admin, {
      id: admin.sub,
      version: self.version,
      status: "INACTIVE",
    }),
  ).rejects.toHaveProperty("code", "SELF_DEACTIVATION");
  const org = await fixture.database.organization.create({
    data: { code: "CONCURRENT", name: "Concurrencia" },
  });
  const actors: Principal[] = [];
  for (let i = 0; i < 2; i++) {
    const user = await fixture.database.user.create({
      data: {
        organizationId: org.id,
        name: `Admin ${i}`,
        email: `concurrent${i}@example.test`,
        credential: { create: { passwordHash: await hashPassword(password) } },
      },
    });
    await grantUsersAdministrator(fixture.database, user.id);
    const session = await auth.openSession(user.id);
    actors.push({ sub: user.id, sessionId: session.id });
  }
  const results = await Promise.allSettled([
    service.setStatus(actors[0], {
      id: actors[1].sub,
      version: 0,
      status: "INACTIVE",
    }),
    service.setStatus(actors[1], {
      id: actors[0].sub,
      version: 0,
      status: "INACTIVE",
    }),
  ]);
  expect(
    results.filter((result) => result.status === "fulfilled"),
  ).toHaveLength(1);
  expect(
    await fixture.database.user.count({
      where: { organizationId: org.id, status: "ACTIVE" },
    }),
  ).toBe(1);
});

it("persiste permisos y asignaciones de roles, limita la delegación y aísla organizaciones", async () => {
  const db = fixture.database;
  const roles = rolesService(db);
  await expect(roles.catalog(viewer)).rejects.toHaveProperty(
    "code",
    "FORBIDDEN",
  );
  await expect(
    roles.create(viewer, { name: "Ajeno", description: "" }),
  ).rejects.toHaveProperty("code", "FORBIDDEN");
  const custom = await roles.create(admin, {
    name: "Delegado local",
    description: "",
  });
  const catalog = await roles.catalog(admin);
  const viewUsers = catalog.permissions.find(
    ({ code }) => code === "user.view",
  )!;
  const viewRoles = catalog.permissions.find(
    ({ code }) => code === "role.view",
  )!;
  const manageRoles = catalog.permissions.find(
    ({ code }) => code === "role.manage",
  )!;
  const manageUsers = catalog.permissions.find(
    ({ code }) => code === "user.manage",
  )!;
  const adminRole = catalog.roles.find(({ code }) => code === "ADMIN")!;
  for (const permission of [viewUsers, viewRoles, manageRoles]) {
    const change = {
      roleId: custom.id,
      permissionId: permission.id,
      assigned: true,
    };
    await roles.setPermission(admin, change);
    await roles.setPermission(admin, change);
  }
  expect(await db.rolePermission.count({ where: { roleId: custom.id } })).toBe(
    3,
  );
  const assignment = { userId: plain.sub, roleId: custom.id, assigned: true };
  await roles.setUserRole(admin, assignment);
  await roles.setUserRole(admin, assignment);
  expect(
    await db.userRole.count({
      where: { userId: plain.sub, roleId: custom.id },
    }),
  ).toBe(1);
  expect(
    (await roles.catalog(plain)).roles.some(({ id }) => id === custom.id),
  ).toBe(true);
  expect((await service.list(plain, {})).total).toBeGreaterThan(0);

  for (const change of [
    () =>
      roles.setPermission(plain, {
        roleId: custom.id,
        permissionId: manageUsers.id,
        assigned: true,
      }),
    () =>
      roles.setPermission(admin, {
        roleId: adminRole.id,
        permissionId: manageRoles.id,
        assigned: false,
      }),
    () => roles.setUserRole(plain, { ...assignment, roleId: adminRole.id }),
    () => roles.setUserRole(admin, { ...assignment, userId: foreignId }),
  ])
    await expect(change()).rejects.toHaveProperty("code", "FORBIDDEN");
  await expect(
    roles.setUserRole(admin, {
      ...assignment,
      organizationId: foreignOrganizationId,
    }),
  ).rejects.toHaveProperty("code", "INVALID_INPUT");
  const foreignRole = await db.role.findFirstOrThrow({
    where: { organizationId: foreignOrganizationId },
  });
  await expect(
    roles.setPermission(admin, {
      roleId: foreignRole.id,
      permissionId: viewUsers.id,
      assigned: true,
    }),
  ).rejects.toHaveProperty("code", "FORBIDDEN");
  expect(
    (await roles.catalog(admin)).roles.some(({ id }) => id === foreignRole.id),
  ).toBe(false);
  expect(
    (await roles.catalog(admin, { roleQuery: "delegado local" })).roles.map(
      ({ id }) => id,
    ),
  ).toEqual([custom.id]);
  await roles.setPermission(admin, {
    roleId: custom.id,
    permissionId: viewRoles.id,
    assigned: false,
  });
  await expect(roles.catalog(plain)).rejects.toHaveProperty(
    "code",
    "FORBIDDEN",
  );

  await roles.setUserRole(admin, { ...assignment, assigned: false });
  await expect(service.list(plain, {})).rejects.toHaveProperty(
    "code",
    "FORBIDDEN",
  );
  const emptyAccount = await service.create(admin, {
    name: "Sin acceso",
    email: "no-role-login@example.test",
  });
  await roles.setUserRole(admin, {
    roleId: adminRole.id,
    userId: emptyAccount.id,
    assigned: true,
  });
  await expect(
    roles.setUserRole(admin, {
      roleId: adminRole.id,
      userId: admin.sub,
      assigned: false,
    }),
  ).rejects.toHaveProperty("code", "LAST_ROLE_MANAGER");
  expect((await roles.catalog(admin)).manage).toBe(true);

  await roles.setUserRole(admin, {
    roleId: adminRole.id,
    userId: plain.sub,
    assigned: true,
  });
  const removals = await Promise.allSettled([
    roles.setUserRole(admin, {
      roleId: adminRole.id,
      userId: plain.sub,
      assigned: false,
    }),
    roles.setUserRole(plain, {
      roleId: adminRole.id,
      userId: admin.sub,
      assigned: false,
    }),
  ]);
  expect(removals.filter(({ status }) => status === "fulfilled")).toHaveLength(
    1,
  );
  expect(
    await db.userRole.count({
      where: {
        roleId: adminRole.id,
        user: { status: "ACTIVE", credential: { isNot: null } },
      },
    }),
  ).toBe(1);
});

it("el comando local habilita credenciales por stdin sin restablecer contraseñas existentes", async () => {
  const organization = await fixture.database.organization.create({
    data: { code: "BITACORA_DEMO", name: "Preparación aislada" },
  });
  const user = await fixture.database.user.create({
    data: {
      organizationId: organization.id,
      name: "Credencial local",
      email: "provision@example.test",
    },
  });
  const secret = crypto.randomUUID();
  function provision(password: string) {
    return spawnSync(
      process.execPath,
      ["--import", "tsx", "scripts/provision-dev-user.ts", user.email],
      {
        env: {
          ...process.env,
          NODE_ENV: "development",
          APP_ENV: "development",
          DIRECT_URL: fixture.url,
          DATABASE_URL: fixture.url,
        },
        input: password + "\n",
        encoding: "utf8",
        timeout: 15000,
      },
    );
  }
  const first = provision(secret);
  expect(first.status).toBe(0);
  expect((first.stdout + first.stderr).includes(secret)).toBe(false);
  const credential =
    await fixture.database.passwordCredential.findUniqueOrThrow({
      where: { userId: user.id },
    });
  expect(
    (await auth.authenticate({ email: user.email, password: secret }))?.id,
  ).toBe(user.id);
  expect(provision(crypto.randomUUID()).status).toBe(1);
  expect(
    await fixture.database.passwordCredential.findUniqueOrThrow({
      where: { userId: user.id },
    }),
  ).toEqual(credential);
}, 30000);
