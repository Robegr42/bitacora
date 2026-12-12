import { expect, test, type Page } from "@playwright/test";
import { login } from "./login";
async function catalogs(page: Page, project: string) {
  const code = `ASSET_${project.toUpperCase()}`;
  await page
    .getByLabel("Nombre o código de la categoría", { exact: true })
    .fill(code);
  await page
    .getByRole("button", { name: "Buscar categoría", exact: true })
    .click();
  await page
    .getByRole("button", {
      name: `Categoría activos ${project} (${code})`,
      exact: true,
    })
    .click();
  await page
    .getByLabel("Nombre o código de la ubicación", { exact: true })
    .fill(code);
  await page
    .getByRole("button", { name: "Buscar ubicación", exact: true })
    .click();
  await page
    .getByRole("button", {
      name: `Centro activos ${project} (${code}) / Sala activos ${project} (${code})`,
      exact: true,
    })
    .click();
}
test("crea un borrador completo con selección de catálogos y confirmación persistida", async ({
  page,
}, info) => {
  if (process.env.BITACORA_E2E_ISOLATED !== "true")
    throw Error("Usa el runner aislado.");
  const project = info.project.name,
    code = `ASSET_${project.toUpperCase()}`;
  await page.goto("/assets/new");
  await expect(page).toHaveURL(/\/login$/);
  await login(page, `admin-${project}@example.test`);
  await page.goto("/assets/new");
  await page
    .getByRole("button", { name: "Guardar borrador", exact: true })
    .click();
  await expect(
    page.getByText("Introduce el nombre del activo.", { exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("Nombre (obligatorio)", { exact: true })
    .fill(`Portátil ${project}`);
  await page
    .getByLabel("Descripción (opcional)", { exact: true })
    .fill("Equipo de prueba");
  await catalogs(page, project);
  await page.getByLabel("Nombre o número de empleado de la persona").fill(code);
  await page
    .getByRole("button", { name: "Buscar persona", exact: true })
    .click();
  await page
    .getByRole("button", {
      name: `Responsable ${project} (${code})`,
      exact: true,
    })
    .click();
  await page
    .getByLabel("Nombre o identificación fiscal del proveedor")
    .fill(code);
  await page
    .getByRole("button", { name: "Buscar proveedor", exact: true })
    .click();
  await page
    .getByRole("button", {
      name: `Proveedor activos ${project} (${code})`,
      exact: true,
    })
    .click();
  await page.getByLabel("Fecha de compra", { exact: true }).fill("2024-02-29");
  await page.getByLabel("Importe de compra", { exact: true }).fill("20.2500");
  await page.getByLabel("Moneda", { exact: true }).fill("EUR");
  await page
    .getByRole("button", { name: "Guardar borrador", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Borrador guardado" }),
  ).toBeVisible();
  await expect(
    page.getByText("Pendiente de numeración", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("20.2500 EUR", { exact: true })).toBeVisible();
  await expect(
    page.getByText(`Responsable ${project}`, { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(`Proveedor activos ${project}`, { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page
    .getByRole("button", { name: "Crear otro borrador", exact: true })
    .click();
  await expect(
    page.getByLabel("Nombre (obligatorio)", { exact: true }),
  ).toHaveValue("");
});
test("permite omitir catálogos opcionales y restringe la cuenta de consulta", async ({
  page,
  browser,
}, info) => {
  if (process.env.BITACORA_E2E_ISOLATED !== "true")
    throw Error("Usa el runner aislado.");
  const project = info.project.name;
  await login(page, `creator-${project}@example.test`);
  await page.goto("/assets/new");
  await expect(
    page.getByText(
      "No tienes permiso para consultar personas. Puedes guardar sin responsable.",
    ),
  ).toBeVisible();
  await expect(
    page.getByText(
      "No tienes permiso para consultar proveedores. Puedes guardar sin proveedor.",
    ),
  ).toBeVisible();
  await page
    .getByLabel("Nombre (obligatorio)", { exact: true })
    .fill(`Mínimo ${project}`);
  await catalogs(page, project);
  await page
    .getByRole("button", { name: "Guardar borrador", exact: true })
    .click();
  await expect(
    page.getByText("Borrador guardado", { exact: true }),
  ).toBeVisible();
  const context = await browser.newContext({ viewport: page.viewportSize() });
  try {
    const reader = await context.newPage();
    await login(reader, `viewer-${project}@example.test`);
    await reader.goto("/assets/new");
    await expect(
      reader.getByRole("heading", { name: "Acceso restringido" }),
    ).toBeVisible();
    await expect(
      reader.getByRole("button", { name: "Guardar borrador" }),
    ).toHaveCount(0);
  } finally {
    await context.close();
  }
});
