import { getToken } from "next-auth/jwt";
import { NextRequest, NextResponse } from "next/server";
import { authConfiguration } from "./auth/configuration";
import { principalSchema } from "./modules/auth/session-claims";

export async function proxy(request: NextRequest) {
  const configuration = authConfiguration();
  if (configuration) {
    try {
      const token = await getToken({
        req: request,
        secret: configuration.secret,
        secureCookie: configuration.secureCookies,
      });
      if (principalSchema.safeParse(token).success) {
        return NextResponse.next();
      }
    } catch {}
  }
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/assets/:path*",
    "/users/:path*",
    "/roles/:path*",
    "/sites/:path*",
    "/locations/:path*",
    "/categories/:path*",
    "/people/:path*",
    "/suppliers/:path*",
  ],
};
