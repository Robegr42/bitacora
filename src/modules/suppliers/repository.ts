import type { Prisma } from "../../generated/prisma/client";
import type { z } from "zod";
import type {
  createSupplierSchema,
  updateSupplierSchema,
  supplierListSchema,
  supplierSearchSchema,
} from "./schemas";
export type SupplierDetails = Prisma.SupplierGetPayload<Record<string, never>>;
export type SupplierOption = Pick<SupplierDetails, "id" | "name" | "taxId">;
const option = {
  id: true,
  name: true,
  taxId: true,
} as const;
const pageSize = 20;
function whereSearch(
  organizationId: string,
  q: string,
): Prisma.SupplierWhereInput {
  if (!q) return { organizationId };
  const search = q.replace(/[\\%_]/g, "\\$&");
  return {
    organizationId,
    OR: [
      { name: { contains: search, mode: "insensitive" } },
      { taxId: { contains: search, mode: "insensitive" } },
    ],
  };
}

function data(values: z.output<typeof createSupplierSchema>) {
  return {
    ...values,
    taxId: values.taxId || null,
    email: values.email || null,
    phone: values.phone || null,
    address: values.address || null,
  };
}
export function suppliersRepository(
  tx: Prisma.TransactionClient,
  organizationId: string,
) {
  return {
    async list({ page, q, status }: z.output<typeof supplierListSchema>) {
      const where = {
        ...whereSearch(organizationId, q),
        status: status === "ALL" ? undefined : status,
      };
      const total = await tx.supplier.count({ where });
      const currentPage = Math.min(
        page,
        Math.max(1, Math.ceil(total / pageSize)),
      );
      const suppliers = await tx.supplier.findMany({
        where,
        orderBy: [{ name: "asc" }, { id: "asc" }],
        skip: (currentPage - 1) * pageSize,
        take: pageSize,
      });
      return { suppliers, total, page: currentPage, pageSize, q, status };
    },
    find(id: string) {
      return tx.supplier.findUnique({
        where: { organizationId_id: { organizationId, id } },
      });
    },
    async search({ page, q }: z.output<typeof supplierSearchSchema>) {
      const options = await tx.supplier.findMany({
        where: { ...whereSearch(organizationId, q), status: "ACTIVE" },
        select: option,
        orderBy: [{ name: "asc" }, { id: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize + 1,
      });
      return {
        options: options.slice(0, pageSize),
        hasNext: options.length > pageSize,
        page,
      };
    },
    create(values: z.output<typeof createSupplierSchema>) {
      return tx.supplier.create({
        data: { ...data(values), organizationId },
        select: { id: true },
      });
    },
    async update({
      id,
      version,
      status,
      ...values
    }: z.output<typeof updateSupplierSchema>) {
      const result = await tx.supplier.updateMany({
        where: { id, organizationId, version },
        data: { ...data(values), status, version: { increment: 1 } },
      });
      return result.count === 1;
    },
  };
}
