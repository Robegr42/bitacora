import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import {
  createLocationSchema,
  locationBranchSchema,
  locationListSchema,
  parentSearchSchema,
  updateLocationSchema,
} from "../../src/modules/locations/schemas";

const siteId = randomUUID();
const values = {
  name: " Auditorio ",
  code: " aud_1 ",
  type: "ROOM",
  parentId: null,
};

it("normaliza el código y rechaza campos que cambian organización o centro", () => {
  expect(createLocationSchema.parse({ ...values, siteId })).toMatchObject({
    name: "Auditorio",
    code: "AUD_1",
    type: "ROOM",
    parentId: null,
  });
  expect(
    createLocationSchema.safeParse({
      ...values,
      siteId,
      organizationId: randomUUID(),
    }).success,
  ).toBe(false);
  const update = { ...values, id: randomUUID(), status: "ACTIVE", version: 0 };
  expect(updateLocationSchema.safeParse(update).success).toBe(true);
  expect(updateLocationSchema.safeParse({ ...update, siteId }).success).toBe(
    false,
  );
  expect(
    updateLocationSchema.safeParse({ ...update, parentId: "sin-id" }).success,
  ).toBe(false);
  expect(
    updateLocationSchema.safeParse({ ...update, type: "Sala" }).success,
  ).toBe(false);
});

it("valida filtros, ámbito y límites de paginación", () => {
  expect(locationListSchema.parse({ siteId, page: "2", q: " aud " })).toEqual({
    siteId,
    page: 2,
    q: "aud",
    status: "ALL",
  });
  expect(parentSearchSchema.safeParse({ q: "aud" }).success).toBe(false);
  expect(parentSearchSchema.safeParse({ siteId, page: 0 }).success).toBe(false);
  expect(locationListSchema.safeParse({ page: 100001 }).success).toBe(false);
});

it("valida el ámbito y los parámetros de una rama", () => {
  const root = { siteId, parentId: null, mode: "browse" };
  expect(locationBranchSchema.parse(root)).toMatchObject({ ...root, page: 1 });
  expect(
    locationBranchSchema.safeParse({ ...root, parentId: "invalido" }).success,
  ).toBe(false);
  expect(
    locationBranchSchema.safeParse({ ...root, mode: "otro" }).success,
  ).toBe(false);
  expect(
    locationBranchSchema.safeParse({ ...root, organizationId: randomUUID() })
      .success,
  ).toBe(false);
});
