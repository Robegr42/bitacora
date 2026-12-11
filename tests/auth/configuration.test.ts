import { describe, expect, it } from "vitest";
import {
  authConfiguration,
  safeAuthRedirect,
} from "../../src/auth/configuration";
import { loginSchema } from "../../src/modules/auth/schemas/login";
import {
  hashPassword,
  verifyPassword,
} from "../../src/modules/auth/services/password";

const environment = {
  APP_ENV: "development",
  AUTH_SECRET: "s".repeat(48),
  NEXTAUTH_URL: "http://localhost:3000",
};

describe("configuración de autenticación", () => {
  it("deniega configuración ausente o débil", () => {
    expect(authConfiguration({})).toBeNull();
    expect(
      authConfiguration({ ...environment, AUTH_SECRET: "short" }),
    ).toBeNull();
    expect(
      authConfiguration({ ...environment, NEXTAUTH_URL: "not-a-url" }),
    ).toBeNull();
  });
  it("solo permite HTTP en desarrollo y loopback", () => {
    expect(authConfiguration(environment)?.secureCookies).toBe(false);
    expect(
      authConfiguration({ ...environment, APP_ENV: "production" }),
    ).toBeNull();
    expect(
      authConfiguration({ ...environment, NEXTAUTH_URL: "http://example.com" }),
    ).toBeNull();
    expect(
      authConfiguration({ ...environment, NEXTAUTH_URL: "https://example.com" })
        ?.secureCookies,
    ).toBe(true);
    for (const url of [
      "https://user:password@example.com",
      "https://example.com/path",
      "https://example.com?x=1",
    ]) {
      expect(
        authConfiguration({ ...environment, NEXTAUTH_URL: url }),
      ).toBeNull();
    }
  });
});

it("las redirecciones solo admiten destinos conocidos del origen configurado", () => {
  const origin = "https://bitacora.example";
  expect(safeAuthRedirect("/login", origin)).toBe(`${origin}/login`);
  expect(safeAuthRedirect(`${origin}/dashboard?ignored=1`, origin)).toBe(
    `${origin}/dashboard`,
  );
  for (const target of [
    "https://evil.example/login",
    "//evil.example",
    "javascript:alert(1)",
    "/api/auth/signout",
    "/\\evil.example/login",
    "https://bitacora.example.evil.example/login",
  ]) {
    expect(safeAuthRedirect(target, origin)).toBe(`${origin}/dashboard`);
  }
});

it("normaliza correo, conserva contraseña exacta y limita entradas", () => {
  expect(
    loginSchema.parse({
      email: " Person@Example.COM ",
      password: " spaces matter ",
    }),
  ).toEqual({ email: "person@example.com", password: " spaces matter " });
  for (const input of [
    { email: "invalid", password: "secret" },
    { email: "person@example.com", password: "" },
    { email: "person@example.com", password: "a".repeat(257) },
    { email: {}, password: [] },
  ]) {
    expect(loginSchema.safeParse(input).success).toBe(false);
  }
});

it("Argon2id verifica contraseñas sin almacenar texto plano y con sal única", async () => {
  const password = "a temporary test password";
  const first = await hashPassword(password);
  const second = await hashPassword(password);
  expect(first).toMatch(/^\$argon2id\$/);
  expect(first).not.toContain(password);
  expect(first).not.toBe(second);
  expect(await verifyPassword(first, password)).toBe(true);
  expect(await verifyPassword(first, "wrong password")).toBe(false);
});
