import { z } from "zod";
import { Prisma, type PrismaClient } from "../../generated/prisma/client";
import type { Principal } from "../auth/session-claims";
import { authorizeOrganizationMutation } from "../permissions/organization-access";
import { authorize } from "../permissions/service";
import { PersonError } from "./errors";
import { peopleRepository } from "./repository";
import {
  personListSchema,
  personSearchSchema,
  createPersonSchema,
  updatePersonSchema,
} from "./schemas";

type Repository = ReturnType<typeof peopleRepository>;

function validate<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new PersonError("INVALID_INPUT");
  return result.data;
}

export function peopleService(database: PrismaClient) {
  function read<T>(
    principal: Principal,
    work: (repository: Repository) => Promise<T>,
  ) {
    return database.$transaction(
      async (tx) => {
        const { organizationId } = await authorize(
          tx,
          principal,
          "person.view",
        );
        return work(peopleRepository(tx, organizationId));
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
            "person.view",
            "person.manage",
          );
          return work(peopleRepository(tx, organizationId));
        },
        { isolationLevel: "ReadCommitted", maxWait: 5000, timeout: 10000 },
      );
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (["P2034", "P2028"].includes(error.code))
          throw new PersonError("CONFLICT");
      }
      throw error;
    }
  }

  return {
    list(principal: Principal, input: unknown) {
      return read(principal, (repository) =>
        repository.list(validate(personListSchema, input)),
      );
    },
    detail(principal: Principal, id: unknown) {
      return read(principal, async (repository) => {
        const person = await repository.find(validate(z.uuid(), id));
        if (!person) throw new PersonError("NOT_FOUND");
        return person;
      });
    },
    search(principal: Principal, input: unknown) {
      return read(principal, (repository) =>
        repository.search(validate(personSearchSchema, input)),
      );
    },
    select(principal: Principal, id: unknown) {
      return read(principal, async (repository) => {
        const person = await repository.find(validate(z.uuid(), id));
        if (!person) throw new PersonError("NOT_FOUND");
        if (person.status !== "ACTIVE") throw new PersonError("INACTIVE");
        return { id: person.id };
      });
    },
    create(principal: Principal, input: unknown) {
      return write(principal, async (repository) => {
        const data = validate(createPersonSchema, input);
        return repository.create(data);
      });
    },
    update(principal: Principal, input: unknown) {
      return write(principal, async (repository) => {
        const data = validate(updatePersonSchema, input);
        const person = await repository.find(data.id);
        if (!person) throw new PersonError("NOT_FOUND");
        if (data.version !== person.version) throw new PersonError("CONFLICT");
        if (!(await repository.update(data))) throw new PersonError("CONFLICT");
        return { id: data.id };
      });
    },
  };
}
