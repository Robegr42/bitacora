import { z } from "zod";
import type { Prisma } from "../../generated/prisma/client";

export const principalSchema = z.object({ sub: z.uuid(), sessionId: z.uuid() });
export type Principal = z.infer<typeof principalSchema>;

export function activeSessionWhere(
  principal: Principal,
): Prisma.AuthSessionWhereInput {
  return {
    id: principal.sessionId,
    userId: principal.sub,
    revokedAt: null,
    expiresAt: { gt: new Date() },
    user: { status: "ACTIVE", organization: { status: "ACTIVE" } },
  };
}
