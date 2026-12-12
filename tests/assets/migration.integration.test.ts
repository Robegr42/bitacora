import { readdir, readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { expect, it } from "vitest";
import { assertDevelopmentSeed } from "../../prisma/seed-data";
import { databasePoolConfig, databaseUrl } from "../../src/db/connection";

it("actualiza B15 conservando usuarios y catálogos sin crear activos", async () => {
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
    const migration = "20261211000400_assets";
    for (const entry of (await readdir("prisma/migrations"))
      .filter((x) => /^\d/.test(x) && x < migration)
      .sort())
      await client.query(
        await readFile(`prisma/migrations/${entry}/migration.sql`, "utf8"),
      );
    const ids = Array.from({ length: 8 }, () => randomUUID());
    const [
      organization,
      user,
      category,
      site,
      location,
      person,
      supplier,
      session,
    ] = ids;
    await client.query(
      'INSERT INTO "Organization" (id,name,code) VALUES ($1,$2,$3)',
      [organization, "Anterior", "PREVIOUS"],
    );
    await client.query(
      'INSERT INTO "Person" (id,"organizationId","firstName","lastName") VALUES ($1,$2,$3,$4)',
      [person, organization, "Ana", "Pérez"],
    );
    await client.query(
      'INSERT INTO "User" (id,"organizationId","personId",name,email) VALUES ($1,$2,$3,$4,$5)',
      [user, organization, person, "Anterior", "previous@example.test"],
    );
    await client.query(
      'INSERT INTO "AssetCategory" (id,"organizationId",name,code) VALUES ($1,$2,$3,$4)',
      [category, organization, "Categoría", "CAT"],
    );
    await client.query(
      'INSERT INTO "Site" (id,"organizationId",name,code) VALUES ($1,$2,$3,$4)',
      [site, organization, "Centro", "SITE"],
    );
    await client.query(
      'INSERT INTO "Location" (id,"organizationId","siteId",name,code,type) VALUES ($1,$2,$3,$4,$5,$6)',
      [location, organization, site, "Ubicación", "LOC", "ROOM"],
    );
    await client.query(
      'INSERT INTO "Supplier" (id,"organizationId",name) VALUES ($1,$2,$3)',
      [supplier, organization, "Proveedor"],
    );
    await client.query(
      'INSERT INTO "PasswordCredential" ("userId","passwordHash") VALUES ($1,$2)',
      [user, "fixture-only"],
    );
    await client.query(
      'INSERT INTO "AuthSession" (id,"userId","expiresAt") VALUES ($1,$2,now()+interval \'1 hour\')',
      [session, user],
    );
    const tables = [
      "Organization",
      "Person",
      "User",
      "AssetCategory",
      "Site",
      "Location",
      "Supplier",
      "PasswordCredential",
      "AuthSession",
    ] as const;
    async function snapshots(connection: pg.Client) {
      const result: Record<string, unknown> = {};
      for (const table of tables)
        result[table] = (
          await connection.query(
            `SELECT row_to_json(row) AS data FROM "${table}" row`,
          )
        ).rows;
      return result;
    }
    const before = await snapshots(client);
    await client.query(
      await readFile(`prisma/migrations/${migration}/migration.sql`, "utf8"),
    );
    expect(await snapshots(client)).toEqual(before);
    expect(
      (await client.query('SELECT count(*)::int AS count FROM "Asset"')).rows,
    ).toEqual([{ count: 0 }]);
    const foreignKeys = await client.query(
      "SELECT count(*)::int AS count FROM pg_constraint WHERE conrelid='\"Asset\"'::regclass AND contype='f'",
    );
    expect(foreignKeys.rows).toEqual([{ count: 7 }]);
  } finally {
    await client?.end();
    try {
      if (created) await admin.query(`DROP DATABASE "${name}"`);
    } finally {
      await admin.end();
    }
  }
}, 45000);
