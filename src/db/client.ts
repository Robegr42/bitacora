import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { databasePoolConfig } from "./connection";

const globalDatabase = globalThis as typeof globalThis & {
  bitacoraPrisma?: PrismaClient;
};

// Lazy access: importing a repository must not open connections during a build.
export function getDatabase(): PrismaClient {
  if (!globalDatabase.bitacoraPrisma) {
    const adapter = new PrismaPg(databasePoolConfig("DATABASE_URL"));
    globalDatabase.bitacoraPrisma = new PrismaClient({
      adapter,
      log: [],
      errorFormat: "minimal",
    });
  }
  return globalDatabase.bitacoraPrisma;
}
