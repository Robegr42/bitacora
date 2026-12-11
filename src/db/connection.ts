import type { PoolConfig } from "pg";

type DatabaseVariable = "DATABASE_URL" | "DIRECT_URL";

// Shared by the application, Prisma CLI and the B03 diagnostic. Never include
// values or driver errors in configuration messages.
export function databaseUrl(
  variable: DatabaseVariable,
  environment: Readonly<Record<string, string | undefined>> = process.env,
): URL {
  const value = environment[variable]?.trim();
  if (!value) {
    throw new Error(`Configura ${variable} en .env.local o en el entorno.`);
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${variable} debe ser una URL PostgreSQL válida.`);
  }
  if (!["postgres:", "postgresql:"].includes(url.protocol) || !url.hostname) {
    throw new Error(`${variable} debe ser una URL PostgreSQL válida.`);
  }
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  const mode = url.searchParams.get("sslmode");
  if (
    (!local && mode !== "verify-full") ||
    (mode && !["disable", "verify-full"].includes(mode))
  ) {
    throw new Error(
      "Usa sslmode=verify-full para conexiones remotas; disable solo se admite en loopback local.",
    );
  }
  for (const key of url.searchParams.keys()) {
    if (key.startsWith("ssl") && key !== "sslmode") {
      throw new Error(
        "Configura certificados adicionales mediante NODE_EXTRA_CA_CERTS, sin parámetros ssl adicionales.",
      );
    }
  }
  return url;
}

export function databasePoolConfig(
  variable: DatabaseVariable,
  environment: Readonly<Record<string, string | undefined>> = process.env,
): PoolConfig {
  const url = databaseUrl(variable, environment);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  const verifyTls = !local || url.searchParams.get("sslmode") === "verify-full";
  url.searchParams.delete("sslmode");
  return {
    connectionString: url.toString(),
    ssl: verifyTls ? { rejectUnauthorized: true } : false,
    max: 5,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 10000,
    query_timeout: 10000,
    statement_timeout: 10000,
    application_name: "bitacora",
    options: "-c timezone=UTC",
  };
}
