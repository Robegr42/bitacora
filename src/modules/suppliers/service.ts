import { z } from "zod";
import { Prisma, type PrismaClient } from "../../generated/prisma/client";
import type { Principal } from "../auth/session-claims";
import { authorizeOrganizationMutation } from "../permissions/organization-access";
import { authorize } from "../permissions/service";
import { SupplierError } from "./errors";
import { suppliersRepository } from "./repository";
import {
  supplierListSchema,
  supplierSearchSchema,
  createSupplierSchema,
  updateSupplierSchema,
} from "./schemas";

type Repository = ReturnType<typeof suppliersRepository>;

function validate<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new SupplierError("INVALID_INPUT");
  return result.data;
}

export function suppliersService(database: PrismaClient) {
  function read<T>(
    principal: Principal,
    work: (repository: Repository) => Promise<T>,
  ) {
    return database.$transaction(
      async (tx) => {
        const { organizationId } = await authorize(
          tx,
          principal,
          "supplier.view",
        );
        return work(suppliersRepository(tx, organizationId));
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
            "supplier.view",
            "supplier.manage",
          );
          return work(suppliersRepository(tx, organizationId));
        },
        { isolationLevel: "ReadCommitted", maxWait: 5000, timeout: 10000 },
      );
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (["P2034", "P2028"].includes(error.code))
          throw new SupplierError("CONFLICT");
      }
      throw error;
    }
  }

  return {
    list(principal: Principal, input: unknown) {
      return read(principal, (repository) =>
        repository.list(validate(supplierListSchema, input)),
      );
    },
    detail(principal: Principal, id: unknown) {
      return read(principal, async (repository) => {
        const supplier = await repository.find(validate(z.uuid(), id));
        if (!supplier) throw new SupplierError("NOT_FOUND");
        return supplier;
      });
    },
    search(principal: Principal, input: unknown) {
      return read(principal, (repository) =>
        repository.search(validate(supplierSearchSchema, input)),
      );
    },
    select(principal: Principal, id: unknown) {
      return read(principal, async (repository) => {
        const supplier = await repository.find(validate(z.uuid(), id));
        if (!supplier) throw new SupplierError("NOT_FOUND");
        if (supplier.status !== "ACTIVE") throw new SupplierError("INACTIVE");
        return { id: supplier.id };
      });
    },
    create(principal: Principal, input: unknown) {
      return write(principal, async (repository) => {
        const data = validate(createSupplierSchema, input);
        return repository.create(data);
      });
    },
    update(principal: Principal, input: unknown) {
      return write(principal, async (repository) => {
        const data = validate(updateSupplierSchema, input);
        const supplier = await repository.find(data.id);
        if (!supplier) throw new SupplierError("NOT_FOUND");
        if (data.version !== supplier.version)
          throw new SupplierError("CONFLICT");
        if (!(await repository.update(data)))
          throw new SupplierError("CONFLICT");
        return { id: data.id };
      });
    },
  };
}
