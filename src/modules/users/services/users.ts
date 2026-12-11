import { z } from "zod";
import { Prisma, type PrismaClient } from "../../../generated/prisma/client";
import { authorize, type AccessContext } from "../../permissions/service";
import type { Principal } from "../../auth/session-claims";
import {
  createUserSchema,
  updateUserSchema,
  userStatusSchema,
  userListSchema,
} from "../schemas/user";
import { userDto, userSelection, usersRepository } from "../repositories/users";
import { UserManagementError } from "./errors";
import { AccessError } from "../../permissions/errors";
import {
  hasActiveManager,
  lockOrganizationAccess,
} from "../../permissions/organization-access";

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new UserManagementError("INVALID_INPUT");
  return result.data;
}

export function usersService(database: PrismaClient) {
  async function mutate<T>(
    principal: Principal,
    work: (tx: Prisma.TransactionClient, context: AccessContext) => Promise<T>,
  ) {
    try {
      return await database.$transaction(
        async (tx) => {
          const initial = await authorize(tx, principal, "user.manage");
          await lockOrganizationAccess(tx, initial.organizationId);
          const context = await authorize(tx, principal, "user.manage");
          if (context.organizationId !== initial.organizationId)
            throw new AccessError("FORBIDDEN");
          return work(tx, context);
        },
        { isolationLevel: "ReadCommitted", maxWait: 5000, timeout: 10000 },
      );
    } catch (error) {
      if (error instanceof UserManagementError) throw error;
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (["P2034", "P2028"].includes(error.code))
          throw new UserManagementError("CONFLICT");
        if (error.code === "P2002")
          throw new UserManagementError("SAVE_FAILED");
      }
      throw error;
    }
  }
  return {
    async list(principal: Principal, input: unknown) {
      return database.$transaction(
        async (tx) => {
          const context = await authorize(tx, principal, "user.view");
          return usersRepository(tx, context.organizationId).list(
            parse(userListSchema, input),
          );
        },
        { isolationLevel: "RepeatableRead" },
      );
    },
    async detail(principal: Principal, id: unknown) {
      return database.$transaction(
        async (tx) => {
          const context = await authorize(tx, principal, "user.view");
          const user = await usersRepository(tx, context.organizationId).find(
            parse(z.uuid(), id),
          );
          if (!user) throw new UserManagementError("NOT_FOUND");
          return userDto(user);
        },
        { isolationLevel: "RepeatableRead" },
      );
    },
    async create(principal: Principal, input: unknown) {
      return mutate(principal, async (tx, context) => {
        const data = parse(createUserSchema, input);
        return userDto(
          await tx.user.create({
            data: { ...data, organizationId: context.organizationId },
            select: userSelection,
          }),
        );
      });
    },
    async update(principal: Principal, input: unknown) {
      return mutate(principal, async (tx, context) => {
        const data = parse(updateUserSchema, input);
        const user = await usersRepository(tx, context.organizationId).find(
          data.id,
        );
        if (!user) throw new UserManagementError("NOT_FOUND");
        if (user.version !== data.version)
          throw new UserManagementError("CONFLICT");
        const emailChanged = user.email !== data.email;
        const result = await tx.user.updateMany({
          where: {
            id: user.id,
            organizationId: context.organizationId,
            version: data.version,
          },
          data: {
            name: data.name,
            email: data.email,
            version: { increment: 1 },
          },
        });
        if (result.count !== 1) throw new UserManagementError("CONFLICT");
        if (emailChanged)
          await tx.authSession.updateMany({
            where: { userId: user.id, revokedAt: null },
            data: { revokedAt: new Date() },
          });
        const updated = await usersRepository(tx, context.organizationId).find(
          user.id,
        );
        if (!updated) throw new UserManagementError("NOT_FOUND");
        return {
          user: userDto(updated),
          reauthenticate: emailChanged && user.id === context.userId,
        };
      });
    },
    async setStatus(principal: Principal, input: unknown) {
      return mutate(principal, async (tx, context) => {
        const data = parse(userStatusSchema, input);
        const user = await usersRepository(tx, context.organizationId).find(
          data.id,
        );
        if (!user) throw new UserManagementError("NOT_FOUND");
        if (data.status === "INACTIVE" && user.id === context.userId)
          throw new UserManagementError("SELF_DEACTIVATION");
        if (user.version !== data.version)
          throw new UserManagementError("CONFLICT");
        if (data.status === "INACTIVE") {
          for (const code of ["user.manage", "role.manage"] as const) {
            if (
              (await hasActiveManager(tx, context.organizationId, code)) &&
              !(await hasActiveManager(
                tx,
                context.organizationId,
                code,
                user.id,
              ))
            )
              throw new UserManagementError(
                code === "user.manage" ? "LAST_ADMIN" : "LAST_ROLE_MANAGER",
              );
          }
        }
        const updated = await tx.user.updateMany({
          where: {
            id: user.id,
            organizationId: context.organizationId,
            version: data.version,
          },
          data: { status: data.status, version: { increment: 1 } },
        });
        if (updated.count !== 1) throw new UserManagementError("CONFLICT");
        if (data.status === "INACTIVE")
          await tx.authSession.updateMany({
            where: { userId: user.id, revokedAt: null },
            data: { revokedAt: new Date() },
          });
        const record = await usersRepository(tx, context.organizationId).find(
          user.id,
        );
        if (!record) throw new UserManagementError("NOT_FOUND");
        return userDto(record);
      });
    },
  };
}
