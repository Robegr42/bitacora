import type { Prisma } from "../../generated/prisma/client";
import type { z } from "zod";
import type {
  createSiteSchema,
  siteListSchema,
  updateSiteSchema,
} from "./schemas";

const detailSelection = {
  id: true,
  name: true,
  code: true,
  address: true,
  status: true,
  version: true,
} satisfies Prisma.SiteSelect;

export type SiteDetails = Prisma.SiteGetPayload<{
  select: typeof detailSelection;
}>;
export type SiteOption = Pick<SiteDetails, "id" | "name" | "code">;
const pageSize = 20;

export function sitesRepository(
  tx: Prisma.TransactionClient,
  organizationId: string,
) {
  return {
    async list({ page, q, status }: z.output<typeof siteListSchema>) {
      const search = q.replace(/[\\%_]/g, "\\$&");
      const where: Prisma.SiteWhereInput = {
        organizationId,
        status: status === "ALL" ? undefined : status,
        OR: search
          ? [
              { name: { contains: search, mode: "insensitive" } },
              { code: { contains: search, mode: "insensitive" } },
            ]
          : undefined,
      };
      const [total, sites] = await Promise.all([
        tx.site.count({ where }),
        tx.site.findMany({
          where,
          select: { id: true, name: true, code: true, status: true },
          orderBy: [{ name: "asc" }, { id: "asc" }],
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
      ]);
      return { sites, total, page, pageSize, q, status };
    },
    find(id: string) {
      return tx.site.findUnique({
        where: { organizationId_id: { organizationId, id } },
        select: detailSelection,
      });
    },
    selectable(id: string) {
      return tx.site.findFirst({
        where: { id, organizationId, status: "ACTIVE" },
        select: { id: true, name: true, code: true },
      });
    },
    hasActiveLocations(siteId: string) {
      return tx.location.findFirst({
        where: { organizationId, siteId, status: "ACTIVE" },
        select: { id: true },
      });
    },
    create({ name, code, address }: z.output<typeof createSiteSchema>) {
      return tx.site.create({
        data: { organizationId, name, code, address: address || null },
        select: { id: true },
      });
    },
    async update({
      id,
      name,
      code,
      address,
      status,
      version,
    }: z.output<typeof updateSiteSchema>) {
      const { count } = await tx.site.updateMany({
        where: { id, organizationId, version },
        data: {
          name,
          code,
          address: address || null,
          status,
          version: { increment: 1 },
        },
      });
      return count === 1;
    },
  };
}
