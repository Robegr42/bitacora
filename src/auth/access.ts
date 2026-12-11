import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { redirect } from "next/navigation";
import { authConfiguration } from "./configuration";
import { getDatabase } from "../db/client";
import { principalSchema } from "../modules/auth/session-claims";
import { resolveAccess } from "../modules/permissions/service";
import { AccessError } from "../modules/permissions/errors";

const currentPrincipal = cache(async () => {
  const configuration = authConfiguration();
  if (!configuration) return null;
  try {
    const token = await getToken({
      req: new NextRequest(configuration.origin, { headers: await headers() }),
      secret: configuration.secret,
      secureCookie: configuration.secureCookies,
    });
    const parsed = principalSchema.safeParse(token);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
});

export async function requirePrincipal() {
  const principal = await currentPrincipal();
  if (!principal) redirect("/login");
  return principal;
}

export async function requireActionPrincipal() {
  const principal = await currentPrincipal();
  if (!principal) throw new AccessError("UNAUTHENTICATED");
  return principal;
}

export const currentAccess = cache(async () => {
  const principal = await currentPrincipal();
  if (!principal) return null;
  try {
    return await resolveAccess(getDatabase(), principal);
  } catch (error) {
    if (error instanceof AccessError && error.code === "UNAUTHENTICATED")
      return null;
    throw error;
  }
});

export async function requireAccess() {
  const context = await currentAccess();
  if (!context) redirect("/login");
  return context;
}
