import { expect, test } from "@playwright/test";
import { login } from "./login";
test("gestiona personas, confirma responsables y restringe la consulta", async ({
  page,
  browser,
}, testInfo) => {
  if (process.env.BITACORA_E2E_ISOLATED !== "true")
    throw new Error("Usa el runner aislado.");
  const project = testInfo.project.name;
  const number = `EMP_${project}`;
  await page.goto("/people");
  await expect(page).toHaveURL(/\/login$/);
  await login(page, `admin-${project}@example.test`);
  await page.goto("/people/new");
  await page.getByLabel("Nombre", { exact: true }).fill("Ana");
  await page.getByLabel("Apellidos", { exact: true }).fill(project);
  await page.getByLabel("Número de empleado", { exact: true }).fill(number);
  await page
    .getByRole("button", { name: "Crear persona", exact: true })
    .click();
  await expect(
    page.getByText("Persona creada.", { exact: true }),
  ).toBeVisible();
  const path = new URL(page.url()).pathname;
  await page.getByLabel("Departamento", { exact: true }).fill("Administración");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(
    page.getByText("Cambios guardados.", { exact: true }),
  ).toBeVisible();
  await page.goto("/people");
  await page
    .getByLabel("Buscar por nombre o número de empleado")
    .fill(`Ana ${project}`);
  await page.getByRole("button", { name: "Filtrar", exact: true }).click();
  await expect(
    page.getByRole("link", { name: `Ana ${project}`, exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("Nombre o número de empleado de la persona")
    .fill(number);
  await page
    .getByRole("button", { name: "Buscar persona", exact: true })
    .click();
  await page
    .getByRole("button", { name: `Ana ${project} (${number})`, exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirmar selección", exact: true })
    .click();
  await expect(page).toHaveURL(new RegExp(path));
  await page
    .getByRole("combobox", { name: "Estado", exact: true })
    .selectOption("INACTIVE");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(
    page.getByText("Cambios guardados.", { exact: true }),
  ).toBeVisible();
  await page.goto("/people");
  await page
    .getByLabel("Nombre o número de empleado de la persona")
    .fill(number);
  await page
    .getByRole("button", { name: "Buscar persona", exact: true })
    .click();
  await expect(
    page.getByText("No se encontraron personas activas."),
  ).toBeVisible();
  await page.getByLabel("Buscar por nombre o número de empleado").fill(number);
  await page
    .getByRole("combobox", { name: "Estado", exact: true })
    .selectOption("INACTIVE");
  await page.getByRole("button", { name: "Filtrar", exact: true }).click();
  await page.getByRole("link", { name: `Ana ${project}`, exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`${path}$`));
  await expect(
    page.getByRole("button", { name: "Guardar cambios", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Estado", exact: true })
    .selectOption("ACTIVE");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(
    page.getByText("Cambios guardados.", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(`${number} · Activa`, { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const context = await browser.newContext({ viewport: page.viewportSize() });
  try {
    const reader = await context.newPage();
    await login(reader, `viewer-${project}@example.test`);
    await reader.goto(path);
    await expect(
      reader.getByRole("main").getByText("Administración", { exact: true }),
    ).toBeVisible();
    await expect(
      reader.getByRole("button", { name: "Guardar cambios" }),
    ).toHaveCount(0);
    await reader.goto("/people/new");
    await expect(
      reader.getByRole("heading", { name: "Acceso restringido" }),
    ).toBeVisible();
    await reader.goto(`/people/${process.env.E2E_FOREIGN_PERSON_ID}`);
    await expect(
      reader.getByText("No se encontró la persona solicitada.", {
        exact: true,
      }),
    ).toBeVisible();
  } finally {
    await context.close();
  }
});
