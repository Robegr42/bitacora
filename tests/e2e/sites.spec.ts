import { test, expect } from "@playwright/test";
import { login } from "./login";

test("gestiona centros propios y limita su selección a centros activos", async ({
  page,
  browser,
}, testInfo) => {
  if (process.env.BITACORA_E2E_ISOLATED !== "true")
    throw new Error("Usa el runner aislado.");
  const project = testInfo.project.name;
  const name = `Centro ${project}`;
  const code = `SITE_${project.toUpperCase()}`;
  await page.goto("/sites");
  await expect(page).toHaveURL(/\/login$/);
  await login(page, `admin-${project}@example.test`);
  await page.goto("/sites");
  await expect(
    page.getByRole("heading", { name: "Centros", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Centro de otra organización", { exact: true }),
  ).toHaveCount(0);

  await page.getByRole("link", { name: "Crear centro", exact: true }).click();
  await page.getByRole("button", { name: "Crear centro", exact: true }).click();
  await expect(page.getByText("Introduce el nombre del centro.")).toBeVisible();
  await page.getByLabel("Nombre", { exact: true }).fill(name);
  await page.getByLabel("Código", { exact: true }).fill(code.toLowerCase());
  await page.getByLabel("Dirección (opcional)").fill("Avenida 10");
  await page.getByRole("button", { name: "Crear centro", exact: true }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Centro creado." }),
  ).toBeVisible();
  const detail = new URL(page.url()).pathname;
  const siteId = detail.split("/").at(-1)!;

  await page.getByLabel("Nombre", { exact: true }).fill(`${name} editado`);
  await page
    .getByRole("button", { name: "Guardar cambios", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: `${name} editado`, exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("status").filter({ hasText: "Cambios guardados." }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Volver a centros" }).click();
  await page.getByLabel("Buscar por nombre o código").fill(code);
  await page.getByRole("button", { name: "Filtrar", exact: true }).click();
  await page.getByLabel("Abrir centro activo").selectOption(siteId);
  await page.getByRole("button", { name: "Abrir", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`${detail}$`));
  await page.getByLabel("Estado", { exact: true }).selectOption("INACTIVE");
  await page
    .getByRole("button", { name: "Guardar cambios", exact: true })
    .click();
  await expect(
    page.getByText(`${code} · Inactivo`, { exact: true }),
  ).toBeVisible();
  await page.goto(`/sites?siteId=${siteId}`);
  await expect(
    page.getByRole("alert").filter({ hasText: "ya no está disponible" }),
  ).toBeVisible();
  await expect(
    page.getByLabel("Abrir centro activo").locator(`option[value="${siteId}"]`),
  ).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);

  const context = await browser.newContext({ viewport: page.viewportSize() });
  try {
    const other = await context.newPage();
    await login(other, "foreign@example.test");
    await other.goto("/sites");
    await expect(
      other.getByRole("link", { name: "Centro de otra organización" }),
    ).toBeVisible();
    await expect(
      other.getByRole("link", { name: `${name} editado` }),
    ).toHaveCount(0);
    await expect(other.getByRole("link", { name: "Crear centro" })).toHaveCount(
      0,
    );
    await other.goto(detail);
    await expect(
      other.getByRole("heading", { name: "Centro no disponible" }),
    ).toBeVisible();
  } finally {
    await context.close();
  }
});
