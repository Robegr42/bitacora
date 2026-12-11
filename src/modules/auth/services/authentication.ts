import type { PrismaClient } from "../../../generated/prisma/client";
import { activeSessionWhere, principalSchema } from "../session-claims";
import { loginSchema } from "../schemas/login";
import { missingIdentityHash, verifyPassword } from "./password";

export const SESSION_SECONDS = 8 * 60 * 60;
export const LOGIN_ATTEMPTS = 10;

export function authenticationService(database: PrismaClient) {
  return {
    async authenticate(input: unknown) {
      const parsed = loginSchema.safeParse(input);
      if (!parsed.success) return null;
      const { email, password } = parsed.data;
      // Atomic across processes. Count before verification so simultaneous
      // attempts cannot all pass the limit. Never trust client IP headers.
      const allowed = await database.$queryRaw<Array<{ email: string }>>`
        INSERT INTO "LoginThrottle" ("email", "attempts", "windowStartedAt")
        VALUES (${email}, 1, CURRENT_TIMESTAMP)
        ON CONFLICT ("email") DO UPDATE SET
          "attempts" = CASE
            WHEN "LoginThrottle"."windowStartedAt" <= CURRENT_TIMESTAMP - INTERVAL '15 minutes'
            THEN 1 ELSE "LoginThrottle"."attempts" + 1 END,
          "windowStartedAt" = CASE
            WHEN "LoginThrottle"."windowStartedAt" <= CURRENT_TIMESTAMP - INTERVAL '15 minutes'
            THEN CURRENT_TIMESTAMP ELSE "LoginThrottle"."windowStartedAt" END
        WHERE "LoginThrottle"."attempts" < ${LOGIN_ATTEMPTS}
          OR "LoginThrottle"."windowStartedAt" <= CURRENT_TIMESTAMP - INTERVAL '15 minutes'
        RETURNING "email"
      `;
      if (allowed.length === 0) return null;
      const user = await database.user.findUnique({
        where: { email },
        select: {
          id: true,
          name: true,
          email: true,
          status: true,
          version: true,
          organization: { select: { status: true } },
          credential: { select: { passwordHash: true } },
        },
      });
      const hash =
        user?.credential?.passwordHash ?? (await missingIdentityHash());
      const valid = await verifyPassword(hash, password);
      if (
        !valid ||
        !user?.credential ||
        user.status !== "ACTIVE" ||
        user.organization.status !== "ACTIVE"
      )
        return null;
      return {
        id: user.id,
        name: user.name,
        email: user.email,
        version: user.version,
      };
    },

    async openSession(userId: string, expectedVersion?: number) {
      return database.$transaction(async (tx) => {
        const initial = await tx.user.findUniqueOrThrow({
          where: { id: userId },
          select: { organizationId: true },
        });
        await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended(${initial.organizationId}, 0))`;
        await tx.user.findFirstOrThrow({
          where: {
            id: userId,
            organizationId: initial.organizationId,
            status: "ACTIVE",
            organization: { status: "ACTIVE" },
            ...(expectedVersion !== undefined
              ? { version: expectedVersion }
              : {}),
          },
          select: { id: true },
        });
        return tx.authSession.create({
          data: {
            userId,
            expiresAt: new Date(Date.now() + SESSION_SECONDS * 1000),
          },
          select: { id: true },
        });
      });
    },

    async identity(claims: unknown) {
      const parsed = principalSchema.safeParse(claims);
      if (!parsed.success) return null;
      const session = await database.authSession.findFirst({
        where: activeSessionWhere(parsed.data),
        select: { user: { select: { id: true, name: true, email: true } } },
      });
      return session?.user ?? null;
    },

    async revoke(claims: unknown) {
      const parsed = principalSchema.safeParse(claims);
      if (!parsed.success) return;
      await database.authSession.updateMany({
        where: {
          id: parsed.data.sessionId,
          userId: parsed.data.sub,
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      });
    },
  };
}
