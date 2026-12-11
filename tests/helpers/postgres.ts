import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import pg from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";
import { databasePoolConfig, databaseUrl } from "../../src/db/connection";
import { assertDevelopmentSeed } from "../../prisma/seed-data";

export async function isolatedDatabase() {
  assertDevelopmentSeed();
  const url = databaseUrl("DIRECT_URL");
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
    throw new Error("Las pruebas requieren PostgreSQL local.");
  const name = `bitacora_test_${randomUUID().replaceAll("-", "")}`;
  const administrator = new pg.Client(databasePoolConfig("DIRECT_URL"));
  administrator.on("error", () => {});
  await administrator.connect();
  let created = false;
  let database: PrismaClient | undefined;
  async function close() {
    try {
      await database?.$disconnect();
    } finally {
      try {
        if (created) await administrator.query(`DROP DATABASE "${name}"`);
      } finally {
        await administrator.end();
      }
    }
  }
  try {
    await administrator.query(`CREATE DATABASE "${name}"`);
    created = true;
    url.pathname = `/${name}`;
    const environment = {
      ...process.env,
      DATABASE_URL: url.toString(),
      DIRECT_URL: url.toString(),
    };
    try {
      execFileSync(
        process.execPath,
        ["node_modules/prisma/build/index.js", "migrate", "deploy"],
        { env: environment, timeout: 30000, stdio: "pipe" },
      );
    } catch {
      throw new Error("No se pudo migrar la DB temporal.");
    }
    database = new PrismaClient({
      adapter: new PrismaPg(databasePoolConfig("DATABASE_URL", environment)),
      log: [],
      errorFormat: "minimal",
    });
    return { database, url: url.toString(), close };
  } catch (error) {
    await close();
    throw error;
  }
}
