import { z } from "zod";
import { Prisma, type PrismaClient } from "../../generated/prisma/client";
import type { Principal } from "../auth/session-claims";
import { authorizeOrganizationMutation } from "../permissions/organization-access";
import { authorize } from "../permissions/service";
import { SiteError } from "./errors";
import { sitesRepository } from "./repository";
import { createSiteSchema, siteListSchema, updateSiteSchema } from "./schemas";

function validate<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new SiteError("INVALID_INPUT");
  return result.data;
}

export function sitesService(database: PrismaClient) {
  async function read<T>(
    principal: Principal,
    work: (repository: ReturnType<typeof sitesRepository>) => Promise<T>,
  ) {
    return database.$transaction(
      async (tx) => {
        const { organizationId } = await authorize(
          tx,
          principal,
          "location.view",
        );
        return work(sitesRepository(tx, organizationId));
      },
      { isolationLevel: "RepeatableRead" },
    );
  }

  async function write<T>(
    principal: Principal,
    work: (repository: ReturnType<typeof sitesRepository>) => Promise<T>,
  ) {
    try {
      return await database.$transaction(
        async (tx) => {
          const { organizationId } = await authorizeOrganizationMutation(
            tx,
            principal,
            "location.view",
            "location.manage",
          );
          return work(sitesRepository(tx, organizationId));
        },
        { isolationLevel: "ReadCommitted", maxWait: 5000, timeout: 10000 },
      );
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2002") throw new SiteError("DUPLICATE_CODE");
        if (["P2034", "P2028"].includes(error.code))
          throw new SiteError("CONFLICT");
      }
      throw error;
    }
  }

  return {
    list(principal: Principal, input: unknown) {
      return read(principal, (repository) =>
        repository.list(validate(siteListSchema, input)),
      );
    },
    detail(principal: Principal, id: unknown) {
      return read(principal, async (repository) => {
        const site = await repository.find(validate(z.uuid(), id));
        if (!site) throw new SiteError("NOT_FOUND");
        return site;
      });
    },
    select(principal: Principal, id: unknown) {
      return read(principal, async (repository) => {
        const site = await repository.selectable(validate(z.uuid(), id));
        if (!site) throw new SiteError("NOT_SELECTABLE");
        return site;
      });
    },
    create(principal: Principal, input: unknown) {
      return write(principal, (repository) =>
        repository.create(validate(createSiteSchema, input)),
      );
    },
    update(principal: Principal, input: unknown) {
      return write(principal, async (repository) => {
        const data = validate(updateSiteSchema, input);
        if (data.status === "INACTIVE") {
          const site = await repository.find(data.id);
          if (!site) throw new SiteError("NOT_FOUND");
          if (site.version !== data.version) throw new SiteError("CONFLICT");
          if (await repository.hasActiveLocations(site.id))
            throw new SiteError("ACTIVE_LOCATIONS");
        }
        if (await repository.update(data)) return { id: data.id };
        if (!(await repository.find(data.id))) throw new SiteError("NOT_FOUND");
        throw new SiteError("CONFLICT");
      });
    },
  };
}
