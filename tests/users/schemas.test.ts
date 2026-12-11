import { expect, it } from "vitest";
import {
  createUserSchema,
  updateUserSchema,
  userListSchema,
  userStatusSchema,
} from "../../src/modules/users/schemas/user";
import { can, assertPermission } from "../../src/modules/permissions/service";

it("normaliza datos y rechaza campos de organización, permisos y contraseñas", () => {
  const input = { name: "  Persona  ", email: "  PERSON@EXAMPLE.COM " };
  expect(createUserSchema.parse(input)).toEqual({
    name: "Persona",
    email: "person@example.com",
  });
  for (const extra of [
    { organizationId: crypto.randomUUID() },
    { roles: ["ADMIN"] },
    { password: "secret" },
    { status: "INACTIVE" },
  ])
    expect(createUserSchema.safeParse({ ...input, ...extra }).success).toBe(
      false,
    );
  expect(
    createUserSchema.safeParse({ name: " ", email: "invalid" }).success,
  ).toBe(false);
});
it("exige versiones, IDs válidos y estados conocidos", () => {
  const input = {
    id: crypto.randomUUID(),
    version: 0,
    name: "Persona",
    email: "person@example.com",
  };
  expect(updateUserSchema.safeParse(input).success).toBe(true);
  expect(
    updateUserSchema.safeParse({ ...input, version: undefined }).success,
  ).toBe(false);
  expect(
    userStatusSchema.safeParse({ id: input.id, version: 0, status: "DELETED" })
      .success,
  ).toBe(false);
});
it("limita filtros y paginación en servidor", () => {
  expect(userListSchema.parse({})).toEqual({ page: 1, q: "", status: "ALL" });
  for (const input of [
    { page: -1 },
    { page: "NaN" },
    { status: "DELETED" },
    { q: "x".repeat(121) },
  ])
    expect(userListSchema.safeParse(input).success).toBe(false);
});
it("evalúa permisos explícitos sin inferirlos del nombre del rol", () => {
  const context = {
    userId: crypto.randomUUID(),
    organizationId: crypto.randomUUID(),
    organization: { name: "Organización de prueba", code: "TEST" },
    permissions: ["user.view"],
  };
  expect(can(context, "user.view")).toBe(true);
  expect(can(null, "user.view")).toBe(false);
  expect(can(context, "user.manage")).toBe(false);
  expect(() => assertPermission(context, "user.manage")).toThrow("permiso");
});
