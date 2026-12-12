import { z } from "zod";
import { Prisma, type PrismaClient } from "../../generated/prisma/client";
import type { Principal } from "../auth/session-claims";
import { authorizeOrganizationMutation } from "../permissions/organization-access";
import { authorize, assertPermission } from "../permissions/service";
import { categoriesRepository } from "../categories/repository";
import { locationsRepository } from "../locations/repository";
import { AssetError } from "./errors";
import { assetsRepository } from "./repository";
import { createAssetSchema, assetCatalogSearchSchema } from "./schemas";
function validate<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new AssetError("INVALID_INPUT");
  return result.data;
}
export function assetsService(database: PrismaClient) {
  return {
    search(principal: Principal, input: unknown) {
      return database.$transaction(
        async (tx) => {
          const data = validate(assetCatalogSearchSchema, input);
          const context = await authorize(
            tx,
            principal,
            "asset.view",
            "asset.create",
            data.kind === "category" ? "category.view" : "location.view",
          );
          return assetsRepository(tx, context.organizationId).search(data);
        },
        { isolationLevel: "RepeatableRead" },
      );
    },
    async create(principal: Principal, input: unknown) {
      try {
        return await database.$transaction(
          async (tx) => {
            const context = await authorizeOrganizationMutation(
              tx,
              principal,
              "asset.view",
              "asset.create",
              "category.view",
              "location.view",
            );
            const data = validate(createAssetSchema, input);
            if (data.responsiblePersonId)
              assertPermission(context, "person.view");
            if (data.supplierId) assertPermission(context, "supplier.view");
            const ancestors = await categoriesRepository(
              tx,
              context.organizationId,
            ).ancestors(data.categoryId);
            if (
              !ancestors.length ||
              !ancestors.some((x) => x.parentId === null) ||
              ancestors.some((x) => x.status !== "ACTIVE")
            )
              throw new AssetError("INVALID_CATEGORY");
            const locations = locationsRepository(tx, context.organizationId);
            const location = await locations.find(data.locationId);
            if (!location || location.site.status !== "ACTIVE")
              throw new AssetError("INVALID_LOCATION");
            const path = (
              await locations.paths(location.site.id, [location.id])
            ).get(location.id);
            if (
              !path?.length ||
              path[0].parentId !== null ||
              path.some((x) => x.status !== "ACTIVE")
            )
              throw new AssetError("INVALID_LOCATION");
            if (
              data.responsiblePersonId &&
              !(await tx.person.findFirst({
                where: {
                  organizationId: context.organizationId,
                  id: data.responsiblePersonId,
                  status: "ACTIVE",
                },
                select: { id: true },
              }))
            )
              throw new AssetError("INVALID_PERSON");
            if (
              data.supplierId &&
              !(await tx.supplier.findFirst({
                where: {
                  organizationId: context.organizationId,
                  id: data.supplierId,
                  status: "ACTIVE",
                },
                select: { id: true },
              }))
            )
              throw new AssetError("INVALID_SUPPLIER");
            return assetsRepository(tx, context.organizationId).create(
              data,
              context.userId,
            );
          },
          { isolationLevel: "ReadCommitted", maxWait: 5000, timeout: 10000 },
        );
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
          if (["P2002", "P2003", "P2034", "P2028"].includes(error.code))
            throw new AssetError("CONFLICT");
          if (error.code === "P2039") throw new AssetError("INVALID_INPUT");
        }
        throw error;
      }
    },
  };
}
