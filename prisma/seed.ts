import "../scripts/load-env";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { databasePoolConfig } from "../src/db/connection";
import { assertDevelopmentSeed, seedDevelopment } from "./seed-data";

async function main() {
  assertDevelopmentSeed();
  const database = new PrismaClient({
    adapter: new PrismaPg(databasePoolConfig("DIRECT_URL")),
    log: [],
    errorFormat: "minimal",
  });
  try {
    await seedDevelopment(database);
    console.log(
      "Seed de desarrollo completado sin sobrescribir datos existentes.",
    );
  } finally {
    await database.$disconnect();
  }
}

main().catch(() => {
  console.error(
    "No se pudo completar el seed. Revisa APP_ENV, DIRECT_URL y las migraciones.",
  );
  process.exitCode = 1;
});
