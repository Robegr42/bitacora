import "./load-env";
import { readFile } from "node:fs/promises";
import pg from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { databasePoolConfig, databaseUrl } from "../src/db/connection";
import { assertDevelopmentSeed } from "../prisma/seed-data";
import { grantUsersAdministrator } from "../prisma/user-permissions";
import { emailSchema } from "../src/modules/auth/schemas/login";

async function main() {
  assertDevelopmentSeed();
  const direct = databaseUrl("DIRECT_URL");
  const runtime = databaseUrl("DATABASE_URL");
  if (
    !["localhost", "127.0.0.1", "[::1]"].includes(direct.hostname) ||
    runtime.username !== "bitacora_app" ||
    direct.host !== runtime.host ||
    direct.pathname !== runtime.pathname
  )
    throw new Error("Requiere las cuentas locales de B05.");
  const saved = JSON.parse(
    await readFile(".bitacora-dev-auth.json", "utf8"),
  ) as { email?: unknown };
  const email = emailSchema.parse(process.argv[2] ?? saved.email);
  const admin = new pg.Client(databasePoolConfig("DIRECT_URL"));
  admin.on("error", () => {});
  await admin.connect();
  try {
    await admin.query(
      'GRANT SELECT ON "Role", "Permission", "RolePermission", "UserRole" TO bitacora_app',
    );
    await admin.query('GRANT INSERT, UPDATE ON "User" TO bitacora_app');
    await admin.query('GRANT INSERT ON "Role" TO bitacora_app');
    await admin.query('GRANT SELECT, INSERT, UPDATE ON "Site" TO bitacora_app');
    await admin.query(
      'GRANT SELECT, INSERT, UPDATE ON "Location", "AssetCategory", "Person", "Supplier" TO bitacora_app',
    );
    await admin.query('GRANT SELECT, INSERT ON "Asset" TO bitacora_app');
    await admin.query(
      'GRANT INSERT, DELETE ON "RolePermission", "UserRole" TO bitacora_app',
    );
  } finally {
    await admin.end();
  }
  const database = new PrismaClient({
    adapter: new PrismaPg(databasePoolConfig("DIRECT_URL")),
    log: [],
    errorFormat: "minimal",
  });
  try {
    const user = await database.user.findFirstOrThrow({
      where: {
        email,
        organization: { code: "BITACORA_DEMO", status: "ACTIVE" },
        status: "ACTIVE",
      },
    });
    await grantUsersAdministrator(database, user.id);
  } finally {
    await database.$disconnect();
  }
  console.log(
    "Administrador local y permisos de usuarios preparados. No se modificaron contraseñas ni otras organizaciones.",
  );
}
main().catch(() => {
  console.error(
    "No se pudo preparar el administrador local. Revisa las migraciones y la preparación B05.",
  );
  process.exitCode = 1;
});
