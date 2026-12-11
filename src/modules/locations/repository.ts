import { Prisma } from "../../generated/prisma/client";
import type { z } from "zod";
import type {
  createLocationSchema,
  locationBranchSchema,
  locationListSchema,
  parentSearchSchema,
  updateLocationSchema,
} from "./schemas";

const optionSelection = { id: true, name: true, code: true } as const;
const summarySelection = {
  ...optionSelection,
  type: true,
  status: true,
  site: { select: { ...optionSelection, status: true } },
  parent: { select: { ...optionSelection, status: true } },
} satisfies Prisma.LocationSelect;
const detailSelection = { ...summarySelection, version: true } as const;

export type LocationOption = Prisma.LocationGetPayload<{
  select: typeof optionSelection;
}>;
export type LocationDetails = Prisma.LocationGetPayload<{
  select: typeof detailSelection;
}>;
export type LocationTreeNode = LocationOption & {
  status: LocationDetails["status"];
  hasChildren: boolean;
};

type PathEntry = LocationOption &
  Pick<LocationDetails, "status"> & {
    parentId: string | null;
  };

const pageSize = 20;
const orderBy = [
  { name: "asc" },
  { id: "asc" },
] satisfies Prisma.LocationOrderByWithRelationInput[];

function searchByNameOrCode(q: string): Prisma.LocationWhereInput {
  const search = q.replace(/[\\%_]/g, "\\$&");
  if (!search) return {};
  return {
    OR: [
      { name: { contains: search, mode: "insensitive" } },
      { code: { contains: search, mode: "insensitive" } },
    ],
  };
}

export function locationsRepository(
  tx: Prisma.TransactionClient,
  organizationId: string,
) {
  return {
    async list({
      page,
      q,
      siteId,
      status,
    }: z.output<typeof locationListSchema>) {
      const where: Prisma.LocationWhereInput = {
        organizationId,
        siteId,
        status: status === "ALL" ? undefined : status,
        ...searchByNameOrCode(q),
      };
      const total = await tx.location.count({ where });
      const locations = await tx.location.findMany({
        where,
        select: summarySelection,
        orderBy,
        skip: (page - 1) * pageSize,
        take: pageSize,
      });
      return { locations, total, page, pageSize, q, status };
    },
    find(id: string) {
      return tx.location.findUnique({
        where: { organizationId_id: { organizationId, id } },
        select: detailSelection,
      });
    },
    findSite(id: string) {
      return tx.site.findUnique({
        where: { organizationId_id: { organizationId, id } },
        select: { ...optionSelection, status: true },
      });
    },
    async searchParents({
      siteId,
      locationId,
      q,
      page,
    }: z.output<typeof parentSearchSchema>) {
      const pattern = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
      const locations = await tx.$queryRaw<LocationOption[]>`
        WITH RECURSIVE excluded AS (
          SELECT "id" FROM "Location"
          WHERE "organizationId" = ${organizationId}::uuid AND "siteId" = ${siteId}::uuid
            AND "id" = ${locationId ?? null}::uuid
          UNION
          SELECT child."id" FROM "Location" child
          JOIN excluded parent ON child."parentId" = parent."id"
          WHERE child."organizationId" = ${organizationId}::uuid AND child."siteId" = ${siteId}::uuid
        )
        SELECT candidate."id", candidate."name", candidate."code" FROM "Location" candidate
        WHERE candidate."organizationId" = ${organizationId}::uuid AND candidate."siteId" = ${siteId}::uuid
          AND candidate."status" = 'ACTIVE'
          ${q ? Prisma.sql`AND (candidate."name" ILIKE ${pattern} OR candidate."code" ILIKE ${pattern})` : Prisma.empty}
          AND NOT EXISTS (SELECT 1 FROM excluded WHERE excluded."id" = candidate."id")
        ORDER BY candidate."name", candidate."id"
        LIMIT ${pageSize + 1} OFFSET ${(page - 1) * pageSize}
      `;
      return {
        locations: locations.slice(0, pageSize),
        hasNextPage: locations.length > pageSize,
      };
    },
    async branch({
      siteId,
      parentId,
      page,
      mode,
      locationId,
    }: z.output<typeof locationBranchSchema>) {
      const visible: Prisma.LocationWhereInput =
        mode === "select"
          ? {
              status: "ACTIVE",
              id: locationId ? { not: locationId } : undefined,
            }
          : {};
      const entries = await tx.location.findMany({
        where: { organizationId, siteId, parentId, ...visible },
        select: {
          ...optionSelection,
          status: true,
          _count: { select: { children: { where: visible } } },
        },
        orderBy,
        skip: (page - 1) * pageSize,
        take: pageSize + 1,
      });
      return {
        nodes: entries.slice(0, pageSize).map(({ _count, ...node }) => ({
          ...node,
          hasChildren: _count.children > 0,
        })),
        hasNextPage: entries.length > pageSize,
      };
    },
    async paths(siteId: string, ids: string[]) {
      const paths = new Map<string, PathEntry[]>();
      if (ids.length === 0) return paths;
      const rows = await tx.$queryRaw<(PathEntry & { origin: string })[]>`
        WITH RECURSIVE ancestors AS (
          SELECT "id" AS origin, "id", "parentId", "name", "code", "status", ARRAY["id"] AS visited
          FROM "Location"
          WHERE "organizationId" = ${organizationId}::uuid
            AND "siteId" = ${siteId}::uuid AND "id" = ANY(ARRAY[${Prisma.join(ids)}]::uuid[])
          UNION ALL
          SELECT child.origin, parent."id", parent."parentId", parent."name", parent."code", parent."status", child.visited || parent."id"
          FROM "Location" parent
          JOIN ancestors child ON child."parentId" = parent."id"
          WHERE parent."organizationId" = ${organizationId}::uuid
            AND parent."siteId" = ${siteId}::uuid
            AND NOT parent."id" = ANY(child.visited)
        )
        SELECT origin, "id", "parentId", "name", "code", "status" FROM ancestors
        ORDER BY cardinality(visited) DESC
      `;
      for (const { origin, ...entry } of rows) {
        const path = paths.get(origin);
        if (path) path.push(entry);
        else paths.set(origin, [entry]);
      }
      return paths;
    },
    hasActiveChildren(siteId: string, parentId: string) {
      return tx.location.findFirst({
        where: { organizationId, siteId, parentId, status: "ACTIVE" },
        select: { id: true },
      });
    },
    create(data: z.output<typeof createLocationSchema>) {
      return tx.location.create({
        data: { ...data, organizationId },
        select: { id: true },
      });
    },
    async update({
      id,
      version,
      ...fields
    }: z.output<typeof updateLocationSchema>) {
      const { count } = await tx.location.updateMany({
        where: { organizationId, id, version },
        data: { ...fields, version: { increment: 1 } },
      });
      return count === 1;
    },
  };
}
