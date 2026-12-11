import "./scripts/load-env";
import { defineConfig } from "prisma/config";
import { databaseUrl } from "./src/db/connection";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  // Offline generation/validation requires no credentials. Commands that access
  // PostgreSQL require DIRECT_URL; never fall back to the runtime account.
  ...(process.env.DIRECT_URL
    ? { datasource: { url: databaseUrl("DIRECT_URL").toString() } }
    : {}),
});
