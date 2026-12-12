import { readdir, readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { expect, it } from "vitest";
import { assertDevelopmentSeed } from "../../prisma/seed-data";
import { databasePoolConfig, databaseUrl } from "../../src/db/connection";

it("migra usuarios existentes sin perder credenciales ni sesiones", async () => {
  assertDevelopmentSeed();
  const url = databaseUrl("DIRECT_URL");
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
    throw new Error("Requiere PostgreSQL local.");
  const name = `bitacora_test_${randomUUID().replaceAll("-", "")}`;
  const admin = new pg.Client({
    ...databasePoolConfig("DIRECT_URL"),
    statement_timeout: 30000,
    query_timeout: 30000,
  });
  await admin.connect();
  let created = false;
  let client: pg.Client | undefined;
  try {
    await admin.query(`CREATE DATABASE "${name}"`);
    created = true;
    url.pathname = `/${name}`;
    client = new pg.Client(
      databasePoolConfig("DIRECT_URL", {
        ...process.env,
        DIRECT_URL: url.toString(),
      }),
    );
    await client.connect();
    const migrations = (await readdir("prisma/migrations"))
      .filter((x) => /^\d/.test(x))
      .sort();
    for (const migration of migrations.filter(
      (x) => x < "20261211000200_people",
    ))
      await client.query(
        await readFile(`prisma/migrations/${migration}/migration.sql`, "utf8"),
      );
    const organizationId = randomUUID(),
      userId = randomUUID(),
      sessionId = randomUUID();
    await client.query(
      'INSERT INTO "Organization" (id,name,code) VALUES ($1,$2,$3)',
      [organizationId, "Prueba", "TEST"],
    );
    await client.query(
      'INSERT INTO "User" (id,"organizationId",name,email) VALUES ($1,$2,$3,$4)',
      [userId, organizationId, "Preexistente", "existing@example.test"],
    );
    await client.query(
      'INSERT INTO "PasswordCredential" ("userId","passwordHash") VALUES ($1,$2)',
      [userId, "fixture-hash"],
    );
    await client.query(
      'INSERT INTO "AuthSession" (id,"userId","expiresAt") VALUES ($1,$2,now()+interval \'1 hour\')',
      [sessionId, userId],
    );
    const before = (await client.query('SELECT * FROM "User"')).rows[0];
    const session = (await client.query('SELECT * FROM "AuthSession"')).rows;
    await client.query(
      await readFile(
        "prisma/migrations/20261211000200_people/migration.sql",
        "utf8",
      ),
    );
    expect((await client.query('SELECT * FROM "User"')).rows).toEqual([
      { ...before, personId: null },
    ]);
    expect((await client.query('SELECT * FROM "AuthSession"')).rows).toEqual(
      session,
    );
    expect(
      (await client.query('SELECT "passwordHash" FROM "PasswordCredential"'))
        .rows,
    ).toEqual([{ passwordHash: "fixture-hash" }]);
  } finally {
    await client?.end();
    try {
      if (created) await admin.query(`DROP DATABASE "${name}"`);
    } finally {
      await admin.end();
    }
  }
}, 45000);
