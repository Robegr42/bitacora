import { z } from "zod";
import { Prisma, type PrismaClient } from "../../generated/prisma/client";
import {
  authorize,
  assertPermission,
  can,
  type AccessContext,
} from "../permissions/service";
import type { Principal } from "../auth/session-claims";
import { AccessError } from "../permissions/errors";
import {
  lockOrganizationAccess,
  hasActiveManager,
} from "../permissions/organization-access";
import { UserManagementError } from "../users/services/errors";
import {
  createRoleSchema,
  roleListSchema,
  rolePermissionSchema,
  userRoleSchema,
} from "./schemas";
import { rolesRepository, type RoleWithPermissions } from "./repository";

function validate<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new UserManagementError("INVALID_INPUT");
  return result.data;
}

function canDelegate(context: AccessContext, role: RoleWithPermissions) {
  return role.permissions.every(({ permission }) =>
    context.permissions.includes(permission.code),
  );
}

export function rolesService(database: PrismaClient) {
  async function mutate<T>(
    principal: Principal,
    work: (tx: Prisma.TransactionClient, context: AccessContext) => Promise<T>,
  ) {
    try {
      return await database.$transaction(
        async (tx) => {
          const initial = await authorize(tx, principal, "role.manage");
          await lockOrganizationAccess(tx, initial.organizationId);
          const context = await authorize(tx, principal, "role.manage");
          if (context.organizationId !== initial.organizationId)
            throw new AccessError("FORBIDDEN");
          const hadUserManager = await hasActiveManager(
            tx,
            context.organizationId,
            "user.manage",
          );
          const result = await work(tx, context);
          if (
            !(await hasActiveManager(tx, context.organizationId, "role.manage"))
          )
            throw new UserManagementError("LAST_ROLE_MANAGER");
          if (
            hadUserManager &&
            !(await hasActiveManager(tx, context.organizationId, "user.manage"))
          )
            throw new UserManagementError("LAST_ADMIN");
          return result;
        },
        { isolationLevel: "ReadCommitted", maxWait: 5000, timeout: 10000 },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        ["P2034", "P2028"].includes(error.code)
      )
        throw new UserManagementError("ROLE_CONFLICT");
      throw error;
    }
  }

  return {
    catalog(principal: Principal, query: unknown = {}) {
      return database.$transaction(
        async (tx) => {
          const context = await authorize(tx, principal, "role.view");
          const repository = rolesRepository(tx, context.organizationId);
          const [result, permissions] = await Promise.all([
            repository.list(validate(roleListSchema, query)),
            repository.permissions(),
          ]);
          const manage = can(context, "role.manage");
          return {
            roles: result.roles.map((role) => ({
              ...role,
              editable: manage && !role.isSystem && canDelegate(context, role),
            })),
            pagination: result.pagination,
            permissions: permissions.filter(({ code }) =>
              context.permissions.includes(code),
            ),
            manage,
          };
        },
        { isolationLevel: "RepeatableRead" },
      );
    },
    assignments(principal: Principal, input: unknown, query: unknown = {}) {
      return database.$transaction(
        async (tx) => {
          const context = await authorize(
            tx,
            principal,
            "user.view",
            "role.manage",
          );
          const repository = rolesRepository(tx, context.organizationId);
          const user = await repository.user(validate(z.uuid(), input));
          if (!user) throw new UserManagementError("NOT_FOUND");
          const assigned = new Set(user.roles.map(({ roleId }) => roleId));
          const result = await repository.list(validate(roleListSchema, query));
          return {
            roles: result.roles.map((role) => ({
              id: role.id,
              name: role.name,
              assigned: assigned.has(role.id),
              editable: canDelegate(context, role),
            })),
            pagination: result.pagination,
          };
        },
        { isolationLevel: "RepeatableRead" },
      );
    },
    create(principal: Principal, input: unknown) {
      return mutate(principal, (tx, { organizationId }) => {
        const { name, description } = validate(createRoleSchema, input);
        return tx.role.create({
          data: {
            organizationId,
            name,
            description: description || null,
            code: `CUSTOM_${crypto.randomUUID()}`,
          },
          select: { id: true },
        });
      });
    },
    setPermission(principal: Principal, input: unknown) {
      return mutate(principal, async (tx, context) => {
        const { roleId, permissionId, assigned } = validate(
          rolePermissionSchema,
          input,
        );
        const role = await rolesRepository(tx, context.organizationId).role(
          roleId,
        );
        const permission = await tx.permission.findUnique({
          where: { id: permissionId },
          select: { code: true },
        });
        if (
          !role ||
          !permission ||
          role.isSystem ||
          !canDelegate(context, role) ||
          !context.permissions.includes(permission.code)
        )
          throw new AccessError("FORBIDDEN");
        if (assigned)
          await tx.rolePermission.createMany({
            data: { roleId, permissionId },
            skipDuplicates: true,
          });
        else
          await tx.rolePermission.deleteMany({
            where: { roleId, permissionId },
          });
      });
    },
    setUserRole(principal: Principal, input: unknown) {
      return mutate(principal, async (tx, context) => {
        assertPermission(context, "user.view");
        const { userId, roleId, assigned } = validate(userRoleSchema, input);
        const { organizationId } = context;
        const repository = rolesRepository(tx, organizationId);
        const [user, role] = await Promise.all([
          repository.user(userId),
          repository.role(roleId),
        ]);
        if (!user || !role || !canDelegate(context, role))
          throw new AccessError("FORBIDDEN");
        if (assigned)
          await tx.userRole.createMany({
            data: { organizationId, userId, roleId },
            skipDuplicates: true,
          });
        else
          await tx.userRole.deleteMany({
            where: { organizationId, userId, roleId },
          });
      });
    },
  };
}
