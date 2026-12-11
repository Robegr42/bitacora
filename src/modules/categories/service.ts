import { z } from "zod";
import { Prisma, type PrismaClient } from "../../generated/prisma/client";
import type { Principal } from "../auth/session-claims";
import { authorizeOrganizationMutation } from "../permissions/organization-access";
import { authorize } from "../permissions/service";
import { CategoryError } from "./errors";
import { categoriesRepository } from "./repository";
import {
  categoryListSchema,
  categoryParentSearchSchema,
  createCategorySchema,
  updateCategorySchema,
} from "./schemas";

type Repository = ReturnType<typeof categoriesRepository>;

function validate<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new CategoryError("INVALID_INPUT");
  return result.data;
}

async function validateParent(
  repository: Repository,
  parentId: string | null,
  active: boolean,
  categoryId?: string,
) {
  if (!parentId) return;
  const ancestors = await repository.ancestors(parentId);
  if (!ancestors.length) throw new CategoryError("INVALID_PARENT");
  if (
    ancestors.some(({ id }) => id === categoryId) ||
    !ancestors.some(({ parentId }) => parentId === null)
  )
    throw new CategoryError("CYCLE");
  if (active && ancestors.some(({ status }) => status !== "ACTIVE"))
    throw new CategoryError("INACTIVE_PARENT");
}

export function categoriesService(database: PrismaClient) {
  function read<T>(
    principal: Principal,
    work: (repository: Repository) => Promise<T>,
  ) {
    return database.$transaction(
      async (tx) => {
        const { organizationId } = await authorize(
          tx,
          principal,
          "category.view",
        );
        return work(categoriesRepository(tx, organizationId));
      },
      { isolationLevel: "RepeatableRead" },
    );
  }

  async function write<T>(
    principal: Principal,
    work: (repository: Repository) => Promise<T>,
  ) {
    try {
      return await database.$transaction(
        async (tx) => {
          const { organizationId } = await authorizeOrganizationMutation(
            tx,
            principal,
            "category.view",
            "category.manage",
          );
          return work(categoriesRepository(tx, organizationId));
        },
        { isolationLevel: "ReadCommitted", maxWait: 5000, timeout: 10000 },
      );
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2002") throw new CategoryError("DUPLICATE_CODE");
        if (["P2034", "P2028"].includes(error.code))
          throw new CategoryError("CONFLICT");
      }
      throw error;
    }
  }

  return {
    list(principal: Principal, input: unknown) {
      return read(principal, (repository) =>
        repository.list(validate(categoryListSchema, input)),
      );
    },
    detail(principal: Principal, id: unknown) {
      return read(principal, async (repository) => {
        const category = await repository.find(validate(z.uuid(), id));
        if (!category) throw new CategoryError("NOT_FOUND");
        return category;
      });
    },
    searchParents(principal: Principal, input: unknown) {
      return read(principal, async (repository) => {
        const data = validate(categoryParentSearchSchema, input);
        if (data.categoryId && !(await repository.find(data.categoryId)))
          throw new CategoryError("NOT_FOUND");
        return repository.searchParents(data);
      });
    },
    create(principal: Principal, input: unknown) {
      return write(principal, async (repository) => {
        const data = validate(createCategorySchema, input);
        await validateParent(repository, data.parentId, true);
        return repository.create(data);
      });
    },
    update(principal: Principal, input: unknown) {
      return write(principal, async (repository) => {
        const data = validate(updateCategorySchema, input);
        const category = await repository.find(data.id);
        if (!category) throw new CategoryError("NOT_FOUND");
        if (data.version !== category.version)
          throw new CategoryError("CONFLICT");
        const active = data.status === "ACTIVE";
        await validateParent(repository, data.parentId, active, data.id);
        // The hierarchy invariant requires an active descendant to have an active direct ancestor.
        if (!active && (await repository.hasActiveChildren(data.id)))
          throw new CategoryError("ACTIVE_CHILDREN");
        if (!(await repository.update(data)))
          throw new CategoryError("CONFLICT");
        return { id: data.id };
      });
    },
  };
}
