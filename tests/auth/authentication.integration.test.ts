import { afterAll, beforeAll, expect, it } from "vitest";
import { isolatedDatabase } from "../helpers/postgres";
import {
  authenticationService,
  LOGIN_ATTEMPTS,
} from "../../src/modules/auth/services/authentication";
import { hashPassword } from "../../src/modules/auth/services/password";

let fixture: Awaited<ReturnType<typeof isolatedDatabase>>;
let service: ReturnType<typeof authenticationService>;
let userId: string;
const password = "temporary-password-for-integration";
const email = "login@example.test";

beforeAll(async () => {
  fixture = await isolatedDatabase();
  service = authenticationService(fixture.database);
  const organization = await fixture.database.organization.create({
    data: { code: "AUTH_TEST", name: "Pruebas" },
  });
  const user = await fixture.database.user.create({
    data: {
      organizationId: organization.id,
      name: "Usuario de prueba",
      email,
      credential: { create: { passwordHash: await hashPassword(password) } },
    },
  });
  userId = user.id;
}, 45000);

afterAll(async () => {
  await fixture?.close();
});

it("autentica una identidad real y rechaza credenciales incorrectas o inexistentes", async () => {
  expect(
    await service.authenticate({ email: "unknown@example.test", password }),
  ).toBeNull();
  expect(
    await service.authenticate({ email, password: "incorrect" }),
  ).toBeNull();
  expect(await service.authenticate({ email: "invalid", password })).toBeNull();
  expect(
    await service.authenticate({ email: " LOGIN@EXAMPLE.TEST ", password }),
  ).toEqual({ id: userId, name: "Usuario de prueba", email, version: 0 });
});

it("rechaza sesión ausente, inventada, vencida, revocada y de otro usuario", async () => {
  expect(await service.identity({})).toBeNull();
  expect(
    await service.identity({ sub: userId, sessionId: crypto.randomUUID() }),
  ).toBeNull();
  const session = await service.openSession(userId);
  const claims = { sub: userId, sessionId: session.id };
  expect((await service.identity(claims))?.id).toBe(userId);
  expect(
    await service.identity({ ...claims, sub: crypto.randomUUID() }),
  ).toBeNull();
  await fixture.database.authSession.update({
    where: { id: session.id },
    data: { expiresAt: new Date(Date.now() - 1000) },
  });
  expect(await service.identity(claims)).toBeNull();
  const current = await service.openSession(userId);
  await service.revoke({ sub: userId, sessionId: current.id });
  expect(
    await service.identity({ sub: userId, sessionId: current.id }),
  ).toBeNull();
  await service.revoke({ sub: userId, sessionId: current.id });
});

it("comprueba el estado actual de usuario y organización en cada acceso", async () => {
  const session = await service.openSession(userId);
  const claims = { sub: userId, sessionId: session.id };
  const user = await fixture.database.user.update({
    where: { id: userId },
    data: { status: "INACTIVE" },
  });
  expect(await service.identity(claims)).toBeNull();
  expect(await service.authenticate({ email, password })).toBeNull();
  await fixture.database.user.update({
    where: { id: userId },
    data: { status: "ACTIVE" },
  });
  await fixture.database.organization.update({
    where: { id: user.organizationId },
    data: { status: "INACTIVE" },
  });
  expect(await service.identity(claims)).toBeNull();
  expect(await service.authenticate({ email, password })).toBeNull();
  await fixture.database.organization.update({
    where: { id: user.organizationId },
    data: { status: "ACTIVE" },
  });
});

it("PostgreSQL respalda unicidad, pertenencia y normalización del usuario", async () => {
  const user = await fixture.database.user.findUniqueOrThrow({
    where: { id: userId },
  });
  const data = {
    organizationId: user.organizationId,
    name: "Otra cuenta",
    email,
  };
  await expect(fixture.database.user.create({ data })).rejects.toMatchObject({
    code: "P2002",
  });
  await expect(
    fixture.database.user.create({
      data: {
        ...data,
        email: "different@example.test",
        organizationId: crypto.randomUUID(),
      },
    }),
  ).rejects.toMatchObject({ code: "P2003" });
  await expect(
    fixture.database.user.create({
      data: { ...data, email: "UPPER@EXAMPLE.TEST" },
    }),
  ).rejects.toThrow();
  expect(await fixture.database.user.count()).toBe(1);
});

it("limita intentos de forma atómica incluso con solicitudes simultáneas", async () => {
  await fixture.database.loginThrottle.deleteMany({ where: { email } });
  const attempts = await Promise.all(
    Array.from({ length: LOGIN_ATTEMPTS + 5 }, () =>
      service.authenticate({ email, password }),
    ),
  );
  expect(attempts.filter(Boolean)).toHaveLength(LOGIN_ATTEMPTS);
  expect(
    (
      await fixture.database.loginThrottle.findUniqueOrThrow({
        where: { email },
      })
    ).attempts,
  ).toBe(LOGIN_ATTEMPTS);
  expect(await service.authenticate({ email, password })).toBeNull();
  await fixture.database.loginThrottle.update({
    where: { email },
    data: { windowStartedAt: new Date(Date.now() - 16 * 60000) },
  });
  expect((await service.authenticate({ email, password }))?.id).toBe(userId);
});
