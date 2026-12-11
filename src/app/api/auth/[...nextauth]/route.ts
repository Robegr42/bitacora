import NextAuth from "next-auth";
import { NextRequest, NextResponse } from "next/server";
import { authConfiguration } from "@/auth/configuration";
import { getAuthOptions } from "@/auth/options";

type Context = { params: Promise<{ nextauth: string[] }> };

async function handler(
  request: NextRequest,
  context: Context,
): Promise<Response> {
  let logoutFailed = false;
  const configuration = authConfiguration();
  const options = getAuthOptions(() => {
    logoutFailed = true;
  });
  if (!configuration || !options) {
    return NextResponse.json(
      { error: "Autenticación no disponible." },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }
  const origin = request.headers.get("origin");
  if (request.method === "POST" && origin && origin !== configuration.origin) {
    return NextResponse.json(
      { error: "Solicitud no permitida." },
      { status: 403, headers: { "Cache-Control": "private, no-store" } },
    );
  }
  try {
    const authenticate: (
      request: NextRequest,
      context: Context,
    ) => Promise<Response> = NextAuth(options);
    const response = await authenticate(request, context);
    if (logoutFailed) {
      return NextResponse.json(
        { error: "No se pudo cerrar la sesión. Inténtalo de nuevo." },
        { status: 503, headers: { "Cache-Control": "private, no-store" } },
      );
    }
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch {
    return NextResponse.json(
      { error: "Autenticación no disponible." },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}

export { handler as GET, handler as POST };
