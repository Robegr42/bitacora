import nextEnv from "@next/env";
import pg from "pg";
import { databasePoolConfig } from "../src/db/connection.ts";

// Avoid printing loader errors: dotenv errors can contain configuration values.
const silentLogger = { info() {}, error() {} };
nextEnv.loadEnvConfig(process.cwd(), true, silentLogger);

const args = process.argv.slice(2);
const variable = args[0] === "--direct" ? "DIRECT_URL" : "DATABASE_URL";

function configuration() {
  if (args.length > 1 || (args.length === 1 && args[0] !== "--direct")) {
    throw new Error("Uso: npm run db:check [-- --direct].");
  }
  if (
    process.env.NODE_ENV === "production" ||
    !["development", "staging"].includes(process.env.APP_ENV)
  ) {
    throw new Error(
      "El diagnóstico requiere APP_ENV=development o staging; no admite producción.",
    );
  }
  return {
    ...databasePoolConfig(variable),
    query_timeout: 5000,
    statement_timeout: 5000,
    application_name: "bitacora-db-check",
    options: "-c default_transaction_read_only=on -c timezone=UTC",
  };
}

let config;
try {
  config = configuration();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

if (config) {
  const client = new pg.Client(config);
  // Keep asynchronous client errors from exposing raw connection information.
  client.on("error", () => {});
  try {
    await client.connect();
    const result = await client.query("SELECT 1 AS ok");
    if (result.rows.length !== 1 || result.rows[0].ok !== 1) {
      throw new Error("Unexpected result");
    }
    console.log(`PostgreSQL: conexión ${variable} verificada (SELECT 1).`);
  } catch {
    console.error(
      `No se pudo verificar ${variable}. Revisa servicio, red, credenciales y certificados TLS. No se modificaron datos.`,
    );
    process.exitCode = 1;
  } finally {
    await client.end().catch(() => {
      console.error("No se pudo cerrar la conexión PostgreSQL correctamente.");
      process.exitCode = 1;
    });
  }
}
