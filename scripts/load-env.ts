import nextEnv from "@next/env";

// Keep CLI environment resolution aligned with Next.js without logging values.
nextEnv.loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production", {
  info() {},
  error() {},
});
