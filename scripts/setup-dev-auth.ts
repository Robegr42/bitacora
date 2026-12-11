import "./load-env";
import { randomBytes } from "node:crypto";
import { readFile, writeFile, lstat, chmod } from "node:fs/promises";
import { z } from "zod";
import pg from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { databasePoolConfig, databaseUrl } from "../src/db/connection";
import { assertDevelopmentSeed } from "../prisma/seed-data";
import { hashPassword } from "../src/modules/auth/services/password";

const credentialsPath = ".bitacora-dev-auth.json";
const role = "bitacora_app";

async function main() {
  assertDevelopmentSeed();
  const direct = databaseUrl("DIRECT_URL");
  if (!["localhost", "127.0.0.1", "[::1]"].includes(direct.hostname)) {
    throw new Error("La preparación solo admite PostgreSQL local.");
  }
  // Refuse symlinks; only update the necessary keys in the existing local file.
  const information = await lstat(".env.local");
  if (!information.isFile() || information.isSymbolicLink())
    throw new Error("Entorno no válido.");
  let contents = await readFile(".env.local", "utf8");
  const current = databaseUrl("DATABASE_URL");
  const runtime = new URL(direct);
  runtime.username = role;
  runtime.password =
    current.username === role
      ? current.password
      : randomBytes(32).toString("base64url");
  if (current.username !== role && current.username !== direct.username) {
    throw new Error(
      "Conserva la cuenta de runtime personalizada y configura los grants manualmente.",
    );
  }

  const administrator = new pg.Client(databasePoolConfig("DIRECT_URL"));
  administrator.on("error", () => {});
  await administrator.connect();
  try {
    await administrator.query("BEGIN");
    const existing = await administrator.query<{ elevated: boolean }>(
      "SELECT (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls) AS elevated FROM pg_roles WHERE rolname = $1",
      [role],
    );
    if (existing.rows[0]?.elevated)
      throw new Error("El rol de runtime tiene permisos elevados.");
    if (existing.rowCount === 0) {
      await administrator.query(
        `CREATE ROLE ${pg.escapeIdentifier(role)} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS PASSWORD ${pg.escapeLiteral(decodeURIComponent(runtime.password))}`,
      );
    } else if (current.username !== role) {
      throw new Error(
        "El rol ya existe; configura DATABASE_URL con su contraseña sin reemplazarla.",
      );
    }
    const databaseName = decodeURIComponent(direct.pathname.slice(1));
    await administrator.query(
      `GRANT CONNECT ON DATABASE ${pg.escapeIdentifier(databaseName)} TO ${pg.escapeIdentifier(role)}`,
    );
    await administrator.query(
      `GRANT USAGE ON SCHEMA public TO ${pg.escapeIdentifier(role)}`,
    );
    await administrator.query(
      `GRANT SELECT ON "Organization", "User", "PasswordCredential" TO ${pg.escapeIdentifier(role)}`,
    );
    await administrator.query(
      `GRANT SELECT, INSERT, UPDATE ON "AuthSession", "LoginThrottle" TO ${pg.escapeIdentifier(role)}`,
    );
    await administrator.query("COMMIT");
  } catch {
    await administrator.query("ROLLBACK");
    throw new Error(
      "No se pudo preparar el rol de runtime sin alterar permisos existentes.",
    );
  } finally {
    await administrator.end();
  }

  function setVariable(key: string, value: string) {
    const expression = new RegExp(`^${key}=.*$`, "m");
    const line = `${key}=${value}`;
    contents = expression.test(contents)
      ? contents.replace(expression, () => line)
      : `${contents.trimEnd()}\n${line}\n`;
  }
  setVariable("DATABASE_URL", runtime.toString());
  if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32)
    setVariable("AUTH_SECRET", randomBytes(48).toString("base64url"));
  if (!process.env.NEXTAUTH_URL)
    setVariable("NEXTAUTH_URL", "http://localhost:3000");
  await chmod(".env.local", 0o600);
  await writeFile(".env.local", contents);

  const database = new PrismaClient({
    adapter: new PrismaPg(databasePoolConfig("DIRECT_URL")),
    log: [],
    errorFormat: "minimal",
  });
  try {
    const organization = await database.organization.findUniqueOrThrow({
      where: { code: "BITACORA_DEMO" },
    });
    if (organization.status !== "ACTIVE")
      throw new Error("La organización de desarrollo no está activa.");
    const email = "desarrollo@bitacora.local";
    const existingUser = await database.user.findUnique({ where: { email } });
    if (
      existingUser &&
      (existingUser.organizationId !== organization.id ||
        existingUser.status !== "ACTIVE")
    ) {
      throw new Error("No se enlazan ni reactivan identidades existentes.");
    }
    if (!existingUser) {
      let password: string;
      try {
        const information = await lstat(credentialsPath);
        if (!information.isFile() || information.isSymbolicLink())
          throw new Error("Archivo de credenciales no válido.");
        const saved = z
          .object({
            email: z.literal(email),
            password: z.string().min(24).max(256),
          })
          .parse(JSON.parse(await readFile(credentialsPath, "utf8")));
        password = saved.password;
      } catch (error) {
        if (
          !(error instanceof Error) ||
          !("code" in error) ||
          error.code !== "ENOENT"
        )
          throw error;
        password = randomBytes(24).toString("base64url");
        await writeFile(
          credentialsPath,
          JSON.stringify({ email, password }, null, 2) + "\n",
          { flag: "wx", mode: 0o600 },
        );
      }
      await database.user.create({
        data: {
          organizationId: organization.id,
          email,
          name: "Cuenta de desarrollo",
          credential: {
            create: { passwordHash: await hashPassword(password) },
          },
        },
      });
    }
  } finally {
    await database.$disconnect();
  }

  // Verify that the restricted account can read authentication data, but cannot
  // create tables or change stored credentials. B06 separately grants User CRUD.
  const client = new pg.Client(
    databasePoolConfig("DATABASE_URL", { DATABASE_URL: runtime.toString() }),
  );
  client.on("error", () => {});
  await client.connect();
  try {
    const result = await client.query<{ ddl: boolean; users: boolean }>(
      `SELECT has_schema_privilege(current_user, 'public', 'CREATE') AS ddl, has_table_privilege(current_user, '"PasswordCredential"', 'UPDATE') AS users`,
    );
    if (result.rows[0].ddl || result.rows[0].users)
      throw new Error("Permisos de runtime excesivos.");
    await client.query('SELECT "id" FROM "User" LIMIT 1');
  } finally {
    await client.end();
  }
  console.log(
    "Autenticación local preparada. Credenciales en .bitacora-dev-auth.json (ignorado por Git); no se imprimen secretos.",
  );
}

main().catch(() => {
  console.error(
    "No se pudo preparar la autenticación local. Comprueba APP_ENV, las migraciones, el seed y las cuentas PostgreSQL. No se restablecen contraseñas existentes.",
  );
  process.exitCode = 1;
});
