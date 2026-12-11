import { z } from "zod";
import { Prisma, type PrismaClient } from "../../generated/prisma/client";
import type { Principal } from "../auth/session-claims";
import { authorizeOrganizationMutation } from "../permissions/organization-access";
import { authorize } from "../permissions/service";
import { LocationError } from "./errors";
import { locationsRepository } from "./repository";
import {
  createLocationSchema,
  locationBranchSchema,
  locationListSchema,
  parentSearchSchema,
  updateLocationSchema,
} from "./schemas";

type Repository = ReturnType<typeof locationsRepository>;

function locationOptions(path: { id: string; name: string; code: string }[]) {
  return path.map(({ id, name, code }) => ({ id, name, code }));
}

function validate<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new LocationError("INVALID_INPUT");
  return result.data;
}

async function validateHierarchy(
  repository: Repository,
  site: { id: string; status: "ACTIVE" | "INACTIVE" },
  parentId: string | null,
  active: boolean,
  locationId?: string,
) {
  if (active && site.status !== "ACTIVE")
    throw new LocationError("INACTIVE_SITE");
  if (!parentId) return;

  const ancestors =
    (await repository.paths(site.id, [parentId])).get(parentId) ?? [];
  if (ancestors.length === 0) throw new LocationError("INVALID_PARENT");
  if (
    ancestors.some(({ id }) => id === locationId) ||
    !ancestors.some(({ parentId }) => parentId === null)
  )
    throw new LocationError("CYCLE");
  if (active && ancestors.some(({ status }) => status !== "ACTIVE"))
    throw new LocationError("INACTIVE_PARENT");
}

async function validateTreeSite(
  repository: Repository,
  siteId: string,
  locationId?: string,
) {
  if (!(await repository.findSite(siteId)))
    throw new LocationError("SITE_NOT_FOUND");
  if (locationId && (await repository.find(locationId))?.site.id !== siteId)
    throw new LocationError("NOT_FOUND");
}

export function locationsService(database: PrismaClient) {
  function read<T>(
    principal: Principal,
    work: (repository: Repository) => Promise<T>,
  ) {
    return database.$transaction(
      async (tx) => {
        const { organizationId } = await authorize(
          tx,
          principal,
          "location.view",
        );
        return work(locationsRepository(tx, organizationId));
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
            "location.view",
            "location.manage",
          );
          return work(locationsRepository(tx, organizationId));
        },
        { isolationLevel: "ReadCommitted", maxWait: 5000, timeout: 10000 },
      );
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2002") throw new LocationError("DUPLICATE_CODE");
        if (["P2034", "P2028"].includes(error.code))
          throw new LocationError("CONFLICT");
      }
      throw error;
    }
  }

  return {
    list(principal: Principal, input: unknown) {
      return read(principal, async (repository) => {
        const data = validate(locationListSchema, input);
        const site = data.siteId
          ? await repository.findSite(data.siteId)
          : null;
        if (data.siteId && !site) throw new LocationError("SITE_NOT_FOUND");
        return { ...(await repository.list(data)), site };
      });
    },
    detail(principal: Principal, id: unknown) {
      return read(principal, async (repository) => {
        const location = await repository.find(validate(z.uuid(), id));
        if (!location) throw new LocationError("NOT_FOUND");
        const paths = await repository.paths(location.site.id, [location.id]);
        return {
          ...location,
          path: locationOptions(paths.get(location.id) ?? []),
        };
      });
    },
    searchParents(principal: Principal, input: unknown) {
      return read(principal, async (repository) => {
        const data = validate(parentSearchSchema, input);
        await validateTreeSite(repository, data.siteId, data.locationId);
        const result = await repository.searchParents(data);
        const paths = await repository.paths(
          data.siteId,
          result.locations.map(({ id }) => id),
        );
        return {
          ...result,
          locations: result.locations.map((option) => ({
            ...option,
            path: locationOptions(paths.get(option.id) ?? []),
          })),
        };
      });
    },
    branch(principal: Principal, input: unknown) {
      return read(principal, async (repository) => {
        const data = validate(locationBranchSchema, input);
        const excludedId = data.mode === "select" ? data.locationId : undefined;
        await validateTreeSite(repository, data.siteId, excludedId);
        if (data.parentId) {
          const parent = await repository.find(data.parentId);
          if (parent?.site.id !== data.siteId)
            throw new LocationError("NOT_FOUND");
          if (data.mode === "select") {
            if (parent.status !== "ACTIVE")
              throw new LocationError("NOT_FOUND");
            if (excludedId) {
              const path = (
                await repository.paths(data.siteId, [parent.id])
              ).get(parent.id);
              if (path?.some(({ id }) => id === excludedId))
                throw new LocationError("NOT_FOUND");
            }
          }
        }
        return repository.branch(data);
      });
    },
    create(principal: Principal, input: unknown) {
      return write(principal, async (repository) => {
        const data = validate(createLocationSchema, input);
        const site = await repository.findSite(data.siteId);
        if (!site) throw new LocationError("SITE_NOT_FOUND");
        await validateHierarchy(repository, site, data.parentId, true);
        return repository.create(data);
      });
    },
    update(principal: Principal, input: unknown) {
      return write(principal, async (repository) => {
        const data = validate(updateLocationSchema, input);
        const location = await repository.find(data.id);
        if (!location) throw new LocationError("NOT_FOUND");
        if (data.version !== location.version)
          throw new LocationError("CONFLICT");
        const active = data.status === "ACTIVE";
        await validateHierarchy(
          repository,
          location.site,
          data.parentId,
          active,
          location.id,
        );
        // An active descendant always has an active direct ancestor in a valid hierarchy.
        if (
          !active &&
          (await repository.hasActiveChildren(location.site.id, location.id))
        )
          throw new LocationError("ACTIVE_CHILDREN");
        if (!(await repository.update(data)))
          throw new LocationError("CONFLICT");
        return { id: location.id };
      });
    },
  };
}
