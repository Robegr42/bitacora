import "server-only";
import type { NextAuthOptions } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { getDatabase } from "../db/client";
import {
  authenticationService,
  SESSION_SECONDS,
} from "../modules/auth/services/authentication";
import { authConfiguration, safeAuthRedirect } from "./configuration";

export function getAuthOptions(
  onLogoutFailure?: () => void,
): NextAuthOptions | null {
  const configuration = authConfiguration();
  if (!configuration) return null;
  const service = () => authenticationService(getDatabase());
  return {
    secret: configuration.secret,
    useSecureCookies: configuration.secureCookies,
    session: { strategy: "jwt", maxAge: SESSION_SECONDS },
    jwt: { maxAge: SESSION_SECONDS },
    pages: { signIn: "/login", error: "/login" },
    providers: [
      Credentials({
        name: "Correo y contraseña",
        credentials: {
          email: { label: "Correo electrónico", type: "email" },
          password: { label: "Contraseña", type: "password" },
        },
        async authorize(credentials) {
          try {
            return await service().authenticate(credentials);
          } catch {
            throw new Error("AuthenticationUnavailable");
          }
        },
      }),
    ],
    callbacks: {
      async jwt({ token, user }) {
        if (user) {
          if (typeof user.version !== "number")
            throw new Error("AuthenticationUnavailable");
          const session = await service().openSession(user.id, user.version);
          token.sessionId = session.id;
          token.sub = user.id;
        }
        return token;
      },
      async session({ session, token }) {
        const user = await service().identity(token);
        // No verified identity means no authenticated application session.
        return user
          ? { expires: session.expires, user }
          : { expires: session.expires };
      },
      redirect({ url }) {
        return safeAuthRedirect(url, configuration.origin);
      },
    },
    events: {
      async signOut(message) {
        if (!("token" in message)) return;
        try {
          await service().revoke(message.token);
        } catch {
          // NextAuth swallows event errors. The route must return failure and
          // retain the cookie if persistence could not confirm revocation.
          onLogoutFailure?.();
          throw new Error("SessionRevocationUnavailable");
        }
      },
    },
    logger: {
      error() {
        console.error(
          JSON.stringify({ level: "error", event: "authentication_error" }),
        );
      },
      warn() {},
      debug() {},
    },
  };
}
