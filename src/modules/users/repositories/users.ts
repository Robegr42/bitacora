import type { Prisma } from "../../../generated/prisma/client";
import type { z } from "zod";
import { userListSchema } from "../schemas/user";

export const userSelection = {
  id: true,
  name: true,
  email: true,
  status: true,
  version: true,
  createdAt: true,
  updatedAt: true,
  credential: { select: { userId: true } },
} satisfies Prisma.UserSelect;
type RecordUser = Prisma.UserGetPayload<{ select: typeof userSelection }>;
export function userDto(user: RecordUser) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    status: user.status,
    version: user.version,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
    hasCredentials: user.credential !== null,
  };
}
export type UserDto = ReturnType<typeof userDto>;
export const USER_PAGE_SIZE = 20;

export function usersRepository(
  database: Prisma.TransactionClient,
  organizationId: string,
) {
  return {
    find(id: string) {
      return database.user.findFirst({
        where: { id, organizationId },
        select: userSelection,
      });
    },
    async list(input: z.infer<typeof userListSchema>) {
      const where: Prisma.UserWhereInput = {
        organizationId,
        ...(input.status !== "ALL" ? { status: input.status } : {}),
        ...(input.q
          ? {
              OR: [
                { name: { contains: input.q, mode: "insensitive" } },
                { email: { contains: input.q, mode: "insensitive" } },
              ],
            }
          : {}),
      };
      const total = await database.user.count({ where });
      const users = await database.user.findMany({
        where,
        select: userSelection,
        orderBy: [{ name: "asc" }, { id: "asc" }],
        skip: (input.page - 1) * USER_PAGE_SIZE,
        take: USER_PAGE_SIZE,
      });
      return {
        users: users.map(userDto),
        total,
        page: input.page,
        pageSize: USER_PAGE_SIZE,
      };
    },
  };
}
