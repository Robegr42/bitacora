import { Prisma } from "../../generated/prisma/client";
import type { z } from "zod";
import type { createAssetSchema, assetCatalogSearchSchema } from "./schemas";
export type AssetCatalogOption = { id: string; label: string };
export function assetsRepository(
  tx: Prisma.TransactionClient,
  organizationId: string,
) {
  return {
    async search({ kind, q, page }: z.output<typeof assetCatalogSearchSchema>) {
      const pattern = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
      const rows =
        kind === "category"
          ? await tx.$queryRaw<AssetCatalogOption[]>`
 WITH RECURSIVE candidates AS (
 SELECT "id","name","code", "name" || ' (' || "code" || ')' AS label, ARRAY["id"] AS visited
 FROM "AssetCategory" WHERE "organizationId"=${organizationId}::uuid AND "parentId" IS NULL AND "status"='ACTIVE'
 UNION ALL
 SELECT c."id",c."name",c."code",p.label || ' / ' || c."name" || ' (' || c."code" || ')',p.visited || c."id"
 FROM "AssetCategory" c JOIN candidates p ON c."parentId"=p."id"
 WHERE c."organizationId"=${organizationId}::uuid AND c."status"='ACTIVE' AND NOT c."id"=ANY(p.visited)
 ) SELECT id,label FROM candidates WHERE "name" ILIKE ${pattern} OR "code" ILIKE ${pattern}
 ORDER BY "name",id LIMIT 21 OFFSET ${(page - 1) * 20}
 `
          : await tx.$queryRaw<AssetCatalogOption[]>`
 WITH RECURSIVE candidates AS (
 SELECT l."id",l."siteId",l."name",s."name" || ' (' || s."code" || ') / ' || l."name" || ' (' || l."code" || ')' AS label,ARRAY[l."id"] AS visited
 FROM "Location" l JOIN "Site" s ON s.id=l."siteId" AND s."organizationId"=l."organizationId"
 WHERE l."organizationId"=${organizationId}::uuid AND l."parentId" IS NULL AND l."status"='ACTIVE' AND s."status"='ACTIVE'
 UNION ALL
 SELECT l."id",l."siteId",l."name",p.label || ' / ' || l."name" || ' (' || l."code" || ')',p.visited || l."id"
 FROM "Location" l JOIN candidates p ON l."parentId"=p.id AND l."siteId"=p."siteId"
 WHERE l."organizationId"=${organizationId}::uuid AND l."status"='ACTIVE' AND NOT l.id=ANY(p.visited)
 ) SELECT id,label FROM candidates WHERE label ILIKE ${pattern}
 ORDER BY "name",id LIMIT 21 OFFSET ${(page - 1) * 20}
 `;
      return { options: rows.slice(0, 20), hasNext: rows.length > 20, page };
    },
    async create(values: z.output<typeof createAssetSchema>, userId: string) {
      const saved = await tx.asset.create({
        data: {
          ...values,
          description: values.description || null,
          serialNumber: values.serialNumber || null,
          manufacturer: values.manufacturer || null,
          model: values.model || null,
          invoiceNumber: values.invoiceNumber || null,
          purchasePrice: values.purchasePrice
            ? new Prisma.Decimal(values.purchasePrice)
            : null,
          currency: values.currency || null,
          purchaseDate: values.purchaseDate
            ? new Date(`${values.purchaseDate}T00:00:00.000Z`)
            : null,
          warrantyUntil: values.warrantyUntil
            ? new Date(`${values.warrantyUntil}T00:00:00.000Z`)
            : null,
          organizationId,
          createdBy: userId,
          updatedBy: userId,
          status: "DRAFT",
        },
        select: {
          id: true,
          name: true,
          description: true,
          status: true,
          inventoryNumber: true,
          serialNumber: true,
          manufacturer: true,
          model: true,
          invoiceNumber: true,
          purchaseDate: true,
          warrantyUntil: true,
          purchasePrice: true,
          currency: true,
          category: { select: { name: true, code: true } },
          location: {
            select: {
              name: true,
              code: true,
              site: { select: { name: true, code: true } },
            },
          },
          responsiblePerson: { select: { firstName: true, lastName: true } },
          supplier: { select: { name: true } },
        },
      });
      return {
        ...saved,
        purchasePrice: saved.purchasePrice?.toFixed(4) ?? null,
        purchaseDate: saved.purchaseDate?.toISOString().slice(0, 10) ?? null,
        warrantyUntil: saved.warrantyUntil?.toISOString().slice(0, 10) ?? null,
      };
    },
  };
}
export type CreatedAsset = Awaited<
  ReturnType<ReturnType<typeof assetsRepository>["create"]>
>;
