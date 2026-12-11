import { expect, test } from "@playwright/test";
import { login } from "./login";

test("gestiona categorías y subcategorías y respeta el acceso de consulta", async ({
  browser,
  page,
}, testInfo) => {
  if (process.env.BITACORA_E2E_ISOLATED !== "true")
    throw new Error("Usa el runner aislado.");
  const project = testInfo.project.name;
  const parentName = `Tecnología ${project}`;
  const parentCode = `TEC_${project.toUpperCase()}`;
  const childName = `Monitores ${project}`;
  const childCode = `MON_${project.toUpperCase()}`;
  await page.goto("/categories");
  await expect(page).toHaveURL(/\/login$/);
  await login(page, `admin-${project}@example.test`);
  await page.goto("/categories/new");
  await page.getByLabel("Nombre", { exact: true }).fill(parentName);
  await page
    .getByLabel("Código", { exact: true })
    .fill(parentCode.toLowerCase());
  await page
    .getByRole("button", { name: "Crear categoría", exact: true })
    .click();
  await expect(
    page.getByText("Categoría creada.", { exact: true }),
  ).toBeVisible();
  const parentPath = new URL(page.url()).pathname;

  await page.goto("/categories/new");
  await page.getByLabel("Nombre", { exact: true }).fill(childName);
  await page.getByLabel("Código", { exact: true }).fill(childCode);
  await page
    .getByLabel("Nombre o código de la categoría superior")
    .fill(parentCode);
  await page.getByRole("button", { name: "Buscar categoría superior" }).click();
  await page
    .getByRole("button", { name: `${parentName} (${parentCode})` })
    .click();
  await page
    .getByRole("button", { name: "Crear categoría", exact: true })
    .click();
  await expect(
    page.getByText("Categoría creada.", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(`${parentName} (${parentCode})`, { exact: true }),
  ).toBeVisible();
  const childPath = new URL(page.url()).pathname;

  await page.goto(parentPath);
  await page.getByLabel("Estado", { exact: true }).selectOption("INACTIVE");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(
    page.getByRole("alert").filter({
      hasText: "Desactiva primero las subcategorías activas.",
    }),
  ).toBeVisible();

  await page.goto(childPath);
  await page.getByLabel("Nombre", { exact: true }).fill(`${childName} editado`);
  await page.getByLabel("Estado", { exact: true }).selectOption("INACTIVE");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(
    page.getByText(`${childCode} · Inactiva`, { exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Volver a categorías" }).click();
  await page.getByLabel("Buscar por nombre o código").fill(childCode);
  await page
    .getByRole("combobox", { name: "Estado", exact: true })
    .selectOption("INACTIVE");
  await page.getByRole("button", { name: "Filtrar" }).click();
  await expect(page).toHaveURL(/status=INACTIVE/);
  await page.getByRole("link", { name: `${childName} editado` }).click();
  await page.getByLabel("Estado", { exact: true }).selectOption("ACTIVE");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(
    page.getByText(`${childCode} · Activa`, { exact: true }),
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
    await reader.goto(childPath);
    await expect(
      reader.getByRole("link", { name: `${parentName} (${parentCode})` }),
    ).toBeVisible();
    await expect(
      reader.getByRole("button", { name: "Guardar cambios" }),
    ).toHaveCount(0);
    await reader.goto("/categories/new");
    await expect(
      reader.getByRole("heading", { name: "Acceso restringido" }),
    ).toBeVisible();
  } finally {
    await context.close();
  }
});
