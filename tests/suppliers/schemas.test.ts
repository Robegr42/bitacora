import { expect, it } from "vitest";
import {
  createSupplierSchema,
  supplierListSchema,
  updateSupplierSchema,
} from "../../src/modules/suppliers/schemas";
it("normaliza opcionales y valida nombre, correo, límites e identidad", () => {
  expect(
    createSupplierSchema.parse({
      name: " Acme ",
      taxId: " Ab-12 ",
      email: " sales@example.test ",
      address: " Calle 1 ",
    }),
  ).toEqual({
    name: "Acme",
    taxId: "Ab-12",
    email: "sales@example.test",
    address: "Calle 1",
  });
  for (const input of [
    { name: "" },
    { name: "X".repeat(161) },
    { name: "Acme", email: "inválido" },
    { name: "Acme", taxId: "X".repeat(65) },
    { name: "Acme", phone: "X".repeat(41) },
    { name: "Acme", address: "X".repeat(501) },
    { name: "Acme", organizationId: crypto.randomUUID() },
    { name: "Acme", status: "INACTIVE" },
  ])
    expect(createSupplierSchema.safeParse(input).success).toBe(false);
  expect(supplierListSchema.parse({})).toEqual({
    q: "",
    page: 1,
    status: "ALL",
  });
  expect(supplierListSchema.safeParse({ page: 0 }).success).toBe(false);
  expect(
    updateSupplierSchema.safeParse({
      name: "Acme",
      id: crypto.randomUUID(),
      version: -1,
      status: "ACTIVE",
    }).success,
  ).toBe(false);
});
