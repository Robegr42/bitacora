import type { Prisma } from "../../generated/prisma/client";
import type { z } from "zod";
import type {
  categoryListSchema,
  categoryParentSearchSchema,
  createCategorySchema,
  updateCategorySchema,
} from "./schemas";

const option = { id: true, name: true, code: true } as const;
const summary = {
  ...option,
  status: true,
  parent: { select: option },
} as const;
const detail = { ...summary, version: true, description: true } as const;
const pageSize = 20;

export type CategoryDetails = Prisma.AssetCategoryGetPayload<{
  select: typeof detail;
}>;
export type CategoryOption = Pick<CategoryDetails, "id" | "name" | "code">;
type Ancestor = {
  id: string;
  parentId: string | null;
  status: CategoryDetails["status"];
};

function escapeSearch(q: string) {
  return q.replace(/[\\%_]/g, "\\$&");
}

export function categoriesRepository(
  tx: Prisma.TransactionClient,
  organizationId: string,
) {
  return {
    async list({ page, q, status }: z.output<typeof categoryListSchema>) {
      const search = escapeSearch(q);
      const where: Prisma.AssetCategoryWhereInput = {
        organizationId,
        status: status === "ALL" ? undefined : status,
        OR: search
          ? [
              { name: { contains: search, mode: "insensitive" } },
              { code: { contains: search, mode: "insensitive" } },
            ]
          : undefined,
      };
      const total = await tx.assetCategory.count({ where });
      const currentPage = Math.min(
        page,
        Math.max(1, Math.ceil(total / pageSize)),
      );
      const categories = await tx.assetCategory.findMany({
        where,
        select: summary,
        orderBy: [{ name: "asc" }, { id: "asc" }],
        skip: (currentPage - 1) * pageSize,
        take: pageSize,
      });
      return { categories, total, page: currentPage, pageSize, q, status };
    },
    find(id: string) {
      return tx.assetCategory.findUnique({
        where: { organizationId_id: { organizationId, id } },
        select: detail,
      });
    },
    ancestors(parentId: string) {
      return tx.$queryRaw<Ancestor[]>`
        WITH RECURSIVE ancestors AS (
          SELECT "id", "parentId", "status" FROM "AssetCategory"
          WHERE "organizationId" = ${organizationId}::uuid AND "id" = ${parentId}::uuid
          UNION
          SELECT category."id", category."parentId", category."status"
          FROM "AssetCategory" category
          JOIN ancestors ON category."id" = ancestors."parentId"
          WHERE category."organizationId" = ${organizationId}::uuid
        )
        SELECT * FROM ancestors
      `;
    },
    async searchParents({
      page,
      q,
      categoryId,
      status,
    }: z.output<typeof categoryParentSearchSchema>) {
      const pattern = `%${escapeSearch(q)}%`;
      const options = await tx.$queryRaw<CategoryOption[]>`
        WITH RECURSIVE excluded AS (
          SELECT "id" FROM "AssetCategory"
          WHERE "organizationId" = ${organizationId}::uuid AND "id" = ${categoryId ?? null}::uuid
          UNION
          SELECT category."id" FROM "AssetCategory" category
          JOIN excluded ON category."parentId" = excluded."id"
          WHERE category."organizationId" = ${organizationId}::uuid
        )
        SELECT category."id", category."name", category."code"
        FROM "AssetCategory" category
        WHERE category."organizationId" = ${organizationId}::uuid
          AND (${status}::text = 'INACTIVE' OR category."status" = 'ACTIVE')
          AND (category."name" ILIKE ${pattern} OR category."code" ILIKE ${pattern})
          AND NOT EXISTS (SELECT 1 FROM excluded WHERE excluded."id" = category."id")
        ORDER BY category."name", category."id"
        LIMIT ${pageSize + 1} OFFSET ${(page - 1) * pageSize}
      `;
      return {
        options: options.slice(0, pageSize),
        hasNext: options.length > pageSize,
        page,
      };
    },
    hasActiveChildren(parentId: string) {
      return tx.assetCategory.findFirst({
        where: { organizationId, parentId, status: "ACTIVE" },
        select: { id: true },
      });
    },
    create({ description, ...data }: z.output<typeof createCategorySchema>) {
      return tx.assetCategory.create({
        data: { ...data, organizationId, description: description || null },
        select: { id: true },
      });
    },
    async update({
      id,
      version,
      description,
      ...data
    }: z.output<typeof updateCategorySchema>) {
      const { count } = await tx.assetCategory.updateMany({
        where: { id, organizationId, version },
        data: {
          ...data,
          description: description || null,
          version: { increment: 1 },
        },
      });
      return count === 1;
    },
  };
}
