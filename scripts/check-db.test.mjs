import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";

const secret = "test-secret-never-log";
const localUrl = `postgresql://tester:${secret}@127.0.0.1:1/test?sslmode=disable`;

function check(env = {}, args = []) {
  const result = spawnSync(
    process.execPath,
    ["scripts/check-db.mjs", ...args],
    {
      env: {
        ...process.env,
        NODE_ENV: "development",
        APP_ENV: "development",
        DATABASE_URL: "",
        DIRECT_URL: "",
        ...env,
      },
      encoding: "utf8",
      timeout: 10000,
    },
  );
  assert.ifError(result.error);
  assert.equal(result.status, 1);
  const output = result.stdout + result.stderr;
  assert.ok(
    !output.includes(secret),
    "El diagnóstico no debe exponer secretos",
  );
  return output;
}

test("variable ausente e inválida producen mensajes controlados", () => {
  assert.match(check(), /Configura DATABASE_URL/);
  assert.match(check({ DATABASE_URL: secret }), /URL PostgreSQL válida/);
});

test("--direct selecciona únicamente DIRECT_URL", () => {
  assert.match(
    check({ DATABASE_URL: localUrl }, ["--direct"]),
    /Configura DIRECT_URL/,
  );
  assert.match(check({}, ["--unknown"]), /Uso:/);
});

test("rechaza producción y entornos no declarados", () => {
  assert.match(check({ NODE_ENV: "production" }), /no admite producción/);
  assert.match(check({ APP_ENV: "production" }), /no admite producción/);
  assert.match(check({ APP_ENV: "" }), /requiere APP_ENV/);
});

test("remoto exige validación TLS y no acepta opciones que la reemplacen", () => {
  for (const mode of ["disable", "require", "no-verify", ""]) {
    const url = `postgresql://tester:${secret}@db.example.invalid/test?sslmode=${mode}`;
    assert.match(check({ DATABASE_URL: url }), /sslmode=verify-full/);
  }
  assert.match(
    check({ DATABASE_URL: `${localUrl}&sslcert=${secret}` }),
    /NODE_EXTRA_CA_CERTS/,
  );
});

test("endpoint inaccesible termina sin conexiones abiertas ni secretos", () => {
  assert.match(
    check({ DATABASE_URL: localUrl }),
    /No se pudo verificar DATABASE_URL/,
  );
  assert.match(
    check({ DIRECT_URL: localUrl }, ["--direct"]),
    /No se pudo verificar DIRECT_URL/,
  );
});
