import type { Prisma } from "../../generated/prisma/client";
import type { z } from "zod";
import type {
  createPersonSchema,
  updatePersonSchema,
  personListSchema,
  personSearchSchema,
} from "./schemas";
export type PersonDetails = Prisma.PersonGetPayload<Record<string, never>>;
export type PersonOption = Pick<
  PersonDetails,
  "id" | "firstName" | "lastName" | "employeeNumber"
>;
const option = {
  id: true,
  firstName: true,
  lastName: true,
  employeeNumber: true,
} as const;
const pageSize = 20;
function whereSearch(
  organizationId: string,
  q: string,
): Prisma.PersonWhereInput {
  if (!q) return { organizationId };
  const search = q.replace(/[\\%_]/g, "\\$&");
  const words = search.split(/\s+/).filter(Boolean);
  return {
    organizationId,
    OR: [
      { employeeNumber: { contains: search, mode: "insensitive" } },
      {
        AND: words.map((word) => ({
          OR: [
            { firstName: { contains: word, mode: "insensitive" as const } },
            { lastName: { contains: word, mode: "insensitive" as const } },
          ],
        })),
      },
    ],
  };
}
function data(values: z.output<typeof createPersonSchema>) {
  return {
    ...values,
    employeeNumber: values.employeeNumber || null,
    email: values.email || null,
    phone: values.phone || null,
    department: values.department || null,
    position: values.position || null,
  };
}
export function peopleRepository(
  tx: Prisma.TransactionClient,
  organizationId: string,
) {
  return {
    async list({ page, q, status }: z.output<typeof personListSchema>) {
      const where = {
        ...whereSearch(organizationId, q),
        status: status === "ALL" ? undefined : status,
      };
      const total = await tx.person.count({ where });
      const currentPage = Math.min(
        page,
        Math.max(1, Math.ceil(total / pageSize)),
      );
      const people = await tx.person.findMany({
        where,
        orderBy: [{ lastName: "asc" }, { firstName: "asc" }, { id: "asc" }],
        skip: (currentPage - 1) * pageSize,
        take: pageSize,
      });
      return { people, total, page: currentPage, pageSize, q, status };
    },
    find(id: string) {
      return tx.person.findUnique({
        where: { organizationId_id: { organizationId, id } },
      });
    },
    async search({ page, q }: z.output<typeof personSearchSchema>) {
      const options = await tx.person.findMany({
        where: { ...whereSearch(organizationId, q), status: "ACTIVE" },
        select: option,
        orderBy: [{ lastName: "asc" }, { firstName: "asc" }, { id: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize + 1,
      });
      return {
        options: options.slice(0, pageSize),
        hasNext: options.length > pageSize,
        page,
      };
    },
    create(values: z.output<typeof createPersonSchema>) {
      return tx.person.create({
        data: { ...data(values), organizationId },
        select: { id: true },
      });
    },
    async update({
      id,
      version,
      status,
      ...values
    }: z.output<typeof updatePersonSchema>) {
      const result = await tx.person.updateMany({
        where: { id, organizationId, version },
        data: { ...data(values), status, version: { increment: 1 } },
      });
      return result.count === 1;
    },
  };
}
