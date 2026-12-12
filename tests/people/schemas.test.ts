import { expect, it } from "vitest";
import {
  createPersonSchema,
  personListSchema,
} from "../../src/modules/people/schemas";
it("valida campos personales y rechaza entradas ajenas al formulario", () => {
  expect(
    createPersonSchema.parse({
      firstName: " Ana ",
      lastName: " Pérez ",
      email: "",
    }),
  ).toEqual({ firstName: "Ana", lastName: "Pérez", email: "" });
  for (const input of [
    { firstName: "", lastName: "Pérez" },
    { firstName: "Ana", lastName: "Pérez", email: "inválido" },
    {
      firstName: "Ana",
      lastName: "Pérez",
      organizationId: crypto.randomUUID(),
    },
  ])
    expect(createPersonSchema.safeParse(input).success).toBe(false);
  expect(personListSchema.parse({})).toEqual({ q: "", page: 1, status: "ALL" });
  expect(personListSchema.safeParse({ page: -1 }).success).toBe(false);
});
