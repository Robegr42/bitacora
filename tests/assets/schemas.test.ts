import { expect, it } from "vitest";
import { createAssetSchema } from "../../src/modules/assets/schemas";
const minimal = {
  name: " Portátil ",
  categoryId: crypto.randomUUID(),
  locationId: crypto.randomUUID(),
  responsiblePersonId: null,
  supplierId: null,
};
it("valida un borrador mínimo y conserva importes como cadenas exactas", () => {
  expect(createAssetSchema.parse(minimal).name).toBe("Portátil");
  expect(
    createAssetSchema.parse({
      ...minimal,
      purchasePrice: "999999999999999.9999",
      currency: "EUR",
      purchaseDate: "2024-02-29",
    }).purchasePrice,
  ).toBe("999999999999999.9999");
  for (const price of ["0", "0.0001", "10.25"])
    expect(
      createAssetSchema.safeParse({
        ...minimal,
        purchasePrice: price,
        currency: "EUR",
      }).success,
    ).toBe(true);
});
it("rechaza fechas imposibles, importes redondeables y valores protegidos", () => {
  for (const values of [
    { name: "" },
    { name: "x".repeat(161) },
    { categoryId: "bad" },
    { purchaseDate: "2025-02-29" },
    { purchaseDate: "0000-01-01" },
    { warrantyUntil: "2026-04-31" },
    { purchasePrice: "-1", currency: "EUR" },
    { purchasePrice: "1.23456", currency: "EUR" },
    { purchasePrice: "1000000000000000", currency: "EUR" },
    { purchasePrice: "NaN", currency: "EUR" },
    { purchasePrice: "1e3", currency: "EUR" },
    { purchasePrice: "1,20", currency: "EUR" },
    { purchasePrice: 1, currency: "EUR" },
    { purchasePrice: "2" },
    { currency: "EUR" },
    { purchasePrice: "2", currency: "eur" },
  ])
    expect(createAssetSchema.safeParse({ ...minimal, ...values }).success).toBe(
      false,
    );
  for (const field of [
    "organizationId",
    "createdBy",
    "updatedBy",
    "status",
    "publicId",
    "inventoryNumber",
    "id",
  ]) {
    expect(
      createAssetSchema.safeParse({ ...minimal, [field]: crypto.randomUUID() })
        .success,
    ).toBe(false);
  }
});
