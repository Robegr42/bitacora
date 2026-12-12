import { expect, test } from "@playwright/test";
import { login } from "./login";
test("gestiona proveedores, confirma proveedores y restringe la consulta", async ({
  page,
  browser,
}, testInfo) => {
  if (process.env.BITACORA_E2E_ISOLATED !== "true")
    throw new Error("Usa el runner aislado.");
  const project = testInfo.project.name;
  const number = `TAX_${project}`;
  await page.goto("/suppliers");
  await expect(page).toHaveURL(/\/login$/);
  await login(page, `admin-${project}@example.test`);
  await page.goto("/suppliers/new");
  await page.getByLabel("Nombre", { exact: true }).fill(`Acme ${project}`);
  await page.getByLabel("Identificación fiscal", { exact: true }).fill(number);
  await page
    .getByRole("button", { name: "Crear proveedor", exact: true })
    .click();
  await expect(
    page.getByText("Proveedor creado.", { exact: true }),
  ).toBeVisible();
  const path = new URL(page.url()).pathname;
  await page.getByLabel("Dirección", { exact: true }).fill("Calle de prueba 1");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(
    page.getByText("Cambios guardados.", { exact: true }),
  ).toBeVisible();
  await page.goto("/suppliers");
  await page
    .getByLabel("Buscar por nombre o identificación fiscal")
    .fill(`Acme ${project}`);
  await page.getByRole("button", { name: "Filtrar", exact: true }).click();
  await expect(
    page.getByRole("link", { name: `Acme ${project}`, exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("Nombre o identificación fiscal del proveedor")
    .fill(number);
  await page
    .getByRole("button", { name: "Buscar proveedor", exact: true })
    .click();
  await page
    .getByRole("button", { name: `Acme ${project} (${number})`, exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirmar selección", exact: true })
    .click();
  await expect(page).toHaveURL(new RegExp(path));
  await expect(
    page.getByRole("button", { name: "Guardar cambios", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Estado", exact: true })
    .selectOption("INACTIVE");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(
    page.getByText("Cambios guardados.", { exact: true }),
  ).toBeVisible();
  await page.goto("/suppliers");
  await page
    .getByLabel("Nombre o identificación fiscal del proveedor")
    .fill(number);
  await page
    .getByRole("button", { name: "Buscar proveedor", exact: true })
    .click();
  await expect(
    page.getByText("No se encontraron proveedores activos."),
  ).toBeVisible();
  await page
    .getByLabel("Buscar por nombre o identificación fiscal")
    .fill(number);
  await page
    .getByRole("combobox", { name: "Estado", exact: true })
    .selectOption("INACTIVE");
  await page.getByRole("button", { name: "Filtrar", exact: true }).click();
  await page
    .getByRole("link", { name: `Acme ${project}`, exact: true })
    .click();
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
    page.getByText(`${number} · Activo`, { exact: true }),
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
      reader.getByRole("main").getByText("Calle de prueba 1", { exact: true }),
    ).toBeVisible();
    await expect(
      reader.getByRole("button", { name: "Guardar cambios" }),
    ).toHaveCount(0);
    await reader.goto("/suppliers/new");
    await expect(
      reader.getByRole("heading", { name: "Acceso restringido" }),
    ).toBeVisible();
    await reader.goto(`/suppliers/${process.env.E2E_FOREIGN_SUPPLIER_ID}`);
    await expect(
      reader.getByText("No se encontró el proveedor solicitado.", {
        exact: true,
      }),
    ).toBeVisible();
  } finally {
    await context.close();
  }
});
