import { describe, expect, it } from "vitest";
import { databasePoolConfig, databaseUrl } from "../../src/db/connection";
import { assertDevelopmentSeed } from "../../prisma/seed-data";

const local = "postgresql://tester:secret@127.0.0.1:54329/test?sslmode=disable";

describe("configuración de persistencia", () => {
  it("separa las credenciales de runtime y administración", () => {
    const environment = { DATABASE_URL: local, DIRECT_URL: "" };
    expect(databasePoolConfig("DATABASE_URL", environment).ssl).toBe(false);
    expect(() => databaseUrl("DIRECT_URL", environment)).toThrow(
      "Configura DIRECT_URL",
    );
  });

  it("exige certificados válidos fuera de loopback", () => {
    const remote = "postgresql://tester:secret@db.example.invalid/test";
    for (const mode of ["", "disable", "require", "no-verify"]) {
      expect(() =>
        databaseUrl("DATABASE_URL", {
          DATABASE_URL: `${remote}?sslmode=${mode}`,
        }),
      ).toThrow("sslmode=verify-full");
    }
    const config = databasePoolConfig("DATABASE_URL", {
      DATABASE_URL: `${remote}?sslmode=verify-full`,
    });
    expect(config.ssl).toEqual({ rejectUnauthorized: true });
    expect(config.connectionString).not.toContain("sslmode");
    expect(() =>
      databaseUrl("DATABASE_URL", {
        DATABASE_URL: `${remote}?sslmode=verify-full&sslcert=secret`,
      }),
    ).toThrow("NODE_EXTRA_CA_CERTS");
  });

  it("los errores de URL no incluyen credenciales", () => {
    for (const value of ["", "secret", "https://tester:secret@localhost/db"]) {
      expect(() =>
        databaseUrl("DATABASE_URL", { DATABASE_URL: value }),
      ).toThrow(/Configura DATABASE_URL|URL PostgreSQL válida/);
      try {
        databaseUrl("DATABASE_URL", { DATABASE_URL: value });
      } catch (error) {
        expect(String(error)).not.toContain("secret");
      }
    }
  });
});

it("el seed solo admite desarrollo explícito", () => {
  expect(() => assertDevelopmentSeed({ APP_ENV: "development" })).not.toThrow();
  for (const environment of [
    {},
    { APP_ENV: "staging" },
    { APP_ENV: "production" },
    { APP_ENV: "development", NODE_ENV: "production" },
  ]) {
    expect(() => assertDevelopmentSeed(environment)).toThrow(
      "requiere APP_ENV=development",
    );
  }
});
