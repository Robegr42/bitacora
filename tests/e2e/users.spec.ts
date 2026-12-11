import { test, expect } from "@playwright/test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";
import { databasePoolConfig } from "../../src/db/connection";
import { hashPassword } from "../../src/modules/auth/services/password";
import { login } from "./login";

test.beforeAll(() => {
  if (process.env.BITACORA_E2E_ISOLATED !== "true")
    throw new Error("Usa el runner aislado.");
});

test("el encabezado muestra la organización de la cuenta autenticada", async ({
  page,
  browser,
}, testInfo) => {
  const header = page.getByRole("banner");
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);
  await expect(
    header.getByText("Organización E2E", { exact: false }),
  ).toHaveCount(0);
  await login(page, `admin-${testInfo.project.name}@example.test`);
  await expect(
    header.getByTitle("Organización E2E", { exact: true }),
  ).toBeVisible();

  const context = await browser.newContext({ viewport: page.viewportSize() });
  try {
    const other = await context.newPage();
    const otherHeader = other.getByRole("banner");
    await login(other, "foreign@example.test");
    await expect(
      otherHeader.getByTitle("Otra organización E2E", { exact: true }),
    ).toBeVisible();
    await expect(
      otherHeader.getByTitle("Organización E2E", { exact: true }),
    ).toHaveCount(0);
    await expect(
      header.getByTitle("Organización E2E", { exact: true }),
    ).toBeVisible();
  } finally {
    await context.close();
  }
});

test("roles personalizados conceden y retiran acceso a una cuenta", async ({
  page,
  browser,
}, testInfo) => {
  const project = testInfo.project.name;
  const roleName = `Consulta de roles ${project}`;
  await page.goto("/roles");
  await expect(page).toHaveURL(/\/login$/);
  await login(page, `admin-${project}@example.test`);
  await page.goto("/roles");
  await expect(
    page.getByRole("heading", { name: "Roles y permisos" }),
  ).toBeVisible();
  await expect(
    page.getByText("Gestor de activos", { exact: false }),
  ).toBeVisible();
  await page.getByLabel("Nombre del rol").fill(roleName);
  await page.getByRole("button", { name: "Crear rol" }).click();
  const role = page.locator("details").filter({ hasText: roleName });
  await role.locator("summary").click();
  await role
    .getByLabel("Permiso")
    .selectOption({ label: "Consultar roles y permisos" });
  await role.getByRole("button", { name: "Añadir permiso" }).click();
  await expect(role.getByText("role.view", { exact: true })).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.goto("/users");
  await page.getByLabel("Buscar por nombre o correo").fill(`viewer-${project}`);
  await page.getByRole("button", { name: "Filtrar", exact: true }).click();
  await page
    .getByRole("link", { name: `Ver usuario Consulta ${project}`, exact: true })
    .click();
  const assign = page.getByRole("button", {
    name: `Asignar ${roleName}`,
    exact: true,
  });
  const remove = page.getByRole("button", {
    name: `Retirar ${roleName}`,
    exact: true,
  });
  const context = await browser.newContext({ viewport: page.viewportSize() });
  try {
    const recipient = await context.newPage();
    await login(recipient, `viewer-${project}@example.test`);
    const rolesLink = recipient.locator('a[href="/roles"]');
    await expect(rolesLink).toHaveCount(0);
    await recipient.goto("/roles");
    await expect(
      recipient.getByRole("heading", { name: "Acceso restringido" }),
    ).toBeVisible();

    await assign.click();
    await expect(remove).toBeVisible();
    await recipient.goto("/roles");
    await expect(
      recipient.getByRole("heading", { name: "Roles y permisos" }),
    ).toBeVisible();
    await expect(
      recipient.getByRole("button", { name: "Crear rol" }),
    ).toHaveCount(0);
    await remove.click();
    await expect(assign).toBeVisible();
    await recipient.reload();
    await expect(
      recipient.getByRole("heading", { name: "Acceso restringido" }),
    ).toBeVisible();
    await expect(rolesLink).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test("admin crea, edita y cambia estado; permisos protegen acciones y organizaciones", async ({
  page,
  browser,
}, testInfo) => {
  const project = testInfo.project.name;
  await page.goto("/users");
  await expect(page).toHaveURL(/\/login$/);
  await login(page, `admin-${project}@example.test`);
  await page.goto("/users");
  await expect(
    page.getByRole("heading", { name: "Usuarios", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Crear usuario", exact: true }).click();
  await page
    .getByRole("button", { name: "Crear usuario", exact: true })
    .click();
  await expect(
    page.getByText("Introduce un nombre de hasta 120 caracteres."),
  ).toBeVisible();
  await page.getByLabel("Nombre", { exact: true }).fill(`Persona ${project}`);
  await page
    .getByLabel("Correo electrónico")
    .fill(`created-${project}@example.test`);
  const pending = page.waitForRequest(
    (request) =>
      request.method() === "POST" && !!request.headers()["next-action"],
  );
  await page
    .getByRole("button", { name: "Crear usuario", exact: true })
    .click();
  const actionRequest = await pending;
  await expect(
    page.getByRole("heading", { name: `Persona ${project}`, exact: true }),
  ).toBeVisible();
  const targetId = new URL(page.url()).pathname.split("/").at(-1)!;
  await expect(
    page.getByText("Sin credenciales", { exact: false }).first(),
  ).toBeVisible();
  await page
    .getByLabel("Nombre", { exact: true })
    .fill(`Persona editada ${project}`);
  await page
    .getByRole("button", { name: "Guardar cambios", exact: true })
    .click();
  await expect(
    page.getByRole("heading", {
      name: `Persona editada ${project}`,
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("status").filter({ hasText: "Cambios guardados" }),
  ).toBeVisible();

  const targetContext = await browser.newContext();
  const targetPage = await targetContext.newPage();
  const database = new PrismaClient({
    adapter: new PrismaPg(databasePoolConfig("DATABASE_URL")),
    log: [],
  });
  try {
    await database.passwordCredential.create({
      data: {
        userId: targetId,
        passwordHash: await hashPassword(process.env.E2E_PASSWORD!),
      },
    });
    await login(targetPage, `created-${project}@example.test`);
    const targetCookies = await targetContext.cookies();
    await page
      .getByRole("button", { name: "Desactivar usuario", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Confirmar cambio", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Activar usuario", exact: true }),
    ).toBeVisible();
    await targetPage.goto("/dashboard");
    await expect(targetPage).toHaveURL(/\/login$/);
    await page
      .getByRole("button", { name: "Activar usuario", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Confirmar cambio", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Desactivar usuario", exact: true }),
    ).toBeVisible();
    await targetContext.addCookies(targetCookies);
    await targetPage.goto("/dashboard");
    await expect(targetPage).toHaveURL(/\/login$/);
    await login(targetPage, `created-${project}@example.test`);
    await targetPage.goto("/users");
    await expect(
      targetPage.getByRole("heading", { name: "Acceso restringido" }),
    ).toBeVisible();

    const forged = await targetContext.request.post("/users/new", {
      headers: {
        "next-action": actionRequest.headers()["next-action"],
        "content-type": "text/plain;charset=UTF-8",
        origin: "http://127.0.0.1:3105",
      },
      data: JSON.stringify([
        {
          name: "Acción no autorizada",
          email: `forged-${project}@example.test`,
        },
      ]),
    });
    expect(await forged.text()).toContain("No tienes permiso");
    expect(
      await database.user.count({
        where: { email: `forged-${project}@example.test` },
      }),
    ).toBe(0);

    await page.goto(`/users/${process.env.E2E_FOREIGN_USER_ID}`);
    await expect(
      page.getByRole("heading", { name: "Usuario no disponible" }),
    ).toBeVisible();
    await page.goto("/users");
    await page
      .getByLabel("Buscar por nombre o correo")
      .fill(`created-${project}`);
    await page.getByRole("button", { name: "Filtrar", exact: true }).click();
    await expect(
      page.getByRole("link", {
        name: `Ver usuario Persona editada ${project}`,
        exact: true,
      }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({ path: testInfo.outputPath("users.png") });
  } finally {
    await targetContext.close();
    await database.$disconnect();
  }

  await page
    .getByRole("button", { name: "Cerrar sesión", exact: true })
    .click();
  await expect(page).toHaveURL(/\/login$/);
  await login(page, `viewer-${project}@example.test`);
  await page.goto("/users");
  await expect(
    page.getByRole("heading", { name: "Usuarios", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Crear usuario", exact: true }),
  ).toHaveCount(0);
  await page.goto(`/users/${targetId}`);
  await expect(
    page.getByRole("button", { name: "Guardar cambios", exact: true }),
  ).toHaveCount(0);
  await page.goto("/users/new");
  await expect(
    page.getByRole("heading", { name: "Acceso restringido" }),
  ).toBeVisible();
});
