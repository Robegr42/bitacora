import { expect, test, type Route } from "@playwright/test";
import { login } from "./login";

test("crea, consulta y mantiene una jerarquía de ubicaciones por centro", async ({
  page,
  browser,
}, testInfo) => {
  if (process.env.BITACORA_E2E_ISOLATED !== "true")
    throw new Error("Usa el runner aislado.");
  test.setTimeout(75000);
  const project = testInfo.project.name;
  const siteName = `Centro de ubicaciones ${project}`;
  const siteCode = `LOC_${project.toUpperCase()}`;
  await page.goto("/locations");
  await expect(page).toHaveURL(/\/login$/);
  await login(page, `admin-${project}@example.test`);

  await page.goto("/sites/new");
  await page.getByLabel("Nombre", { exact: true }).fill(siteName);
  await page.getByLabel("Código", { exact: true }).fill(siteCode);
  await page.getByRole("button", { name: "Crear centro" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Centro creado." }),
  ).toBeVisible();
  const siteUrl = new URL(page.url()).pathname;
  const siteId = siteUrl.split("/").at(-1)!;

  await page.goto("/locations/new");
  await page.getByLabel("Buscar centro por nombre o código").fill(siteCode);
  await page
    .getByRole("button", { name: "Buscar centro", exact: true })
    .click();
  await page.getByLabel("Centro", { exact: true }).selectOption(siteId);
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page).toHaveURL(
    new RegExp(`/locations/new\\?siteId=${siteId}$`),
  );
  const createURL = new URL(page.url()).pathname + new URL(page.url()).search;
  await page
    .getByRole("button", { name: "Crear ubicación", exact: true })
    .click();
  await expect(
    page.getByText("Introduce el nombre de la ubicación."),
  ).toBeVisible();
  await page.getByLabel("Nombre", { exact: true }).fill("Edificio principal");
  await page.getByLabel("Código", { exact: true }).fill("edificio");
  await page
    .getByRole("combobox", { name: "Tipo", exact: true })
    .selectOption("BUILDING");
  await page
    .getByRole("button", { name: "Crear ubicación", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Ubicación creada." }),
  ).toBeVisible();
  const root = new URL(page.url()).pathname;

  await page.goto(createURL);
  await page.getByLabel("Nombre", { exact: true }).fill("Sala 201");
  await page.getByLabel("Código", { exact: true }).fill("sala_201");
  await page
    .getByRole("combobox", { name: "Tipo", exact: true })
    .selectOption("ROOM");
  await page.getByLabel("Buscar ubicación superior").fill("edi");
  await page.getByLabel("Buscar ubicación superior").press("Enter");
  await page
    .getByRole("button", { name: "Edificio principal (EDIFICIO)", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Crear ubicación", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Ubicación creada." }),
  ).toBeVisible();
  const child = new URL(page.url()).pathname;
  await expect(
    page.getByRole("link", { name: "Edificio principal (EDIFICIO)" }),
  ).toHaveAttribute("href", root);
  await page.getByLabel("Nombre", { exact: true }).fill("Sala de reuniones");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(
    page.getByRole("heading", { name: "Sala de reuniones" }),
  ).toBeVisible();

  await page.goto(createURL);
  await page.getByLabel("Nombre", { exact: true }).fill("Puesto de trabajo");
  await page.getByLabel("Código", { exact: true }).fill("puesto");
  const picker = page.getByRole("group", { name: "Ubicación superior" });
  await picker
    .getByRole("button", { name: "Explorar jerarquía" })
    .press("Enter");
  const expand = picker.getByRole("button", {
    name: "Expandir Edificio principal (EDIFICIO)",
  });
  await expand.press("Enter");
  const collapse = picker.getByRole("button", {
    name: "Contraer Edificio principal (EDIFICIO)",
  });
  await expect(collapse).toBeFocused();
  const room = picker.getByRole("button", {
    name: "Sala de reuniones (SALA_201)",
  });
  await room.click();
  const path = "Edificio principal (EDIFICIO) / Sala de reuniones (SALA_201)";
  await expect(picker.getByText(path, { exact: true })).toBeVisible();
  await collapse.press("Enter");
  await expect(room).toBeHidden();
  await page
    .getByRole("button", { name: "Crear ubicación", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Ubicación creada." }),
  ).toBeVisible();
  await page.reload();
  await expect(picker.getByText(path, { exact: true })).toBeVisible();
  await picker.getByRole("button", { name: "Dejar en la raíz" }).click();
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Cambios guardados." }),
  ).toBeVisible();
  await page.reload();
  await expect(
    picker.getByText("Raíz del centro", { exact: true }),
  ).toBeVisible();

  await page.goto(siteUrl);
  await page
    .getByRole("combobox", { name: "Estado", exact: true })
    .selectOption("INACTIVE");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "Desactiva las ubicaciones activas" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Ver ubicaciones del centro" }).click();
  const tree = page.getByRole("region", { name: "Árbol de ubicaciones" });
  const treeRoute = /\/locations\?siteId=/;
  const failBranch = (route: Route) =>
    route.request().method() === "POST" ? route.abort() : route.fallback();
  await page.route(treeRoute, failBranch);
  await tree.getByRole("button", { name: "Explorar jerarquía" }).click();
  await expect(tree.getByRole("alert")).toContainText(
    "No se pudo cargar la rama",
  );
  await page.unroute(treeRoute, failBranch);
  await tree.getByRole("button", { name: "Reintentar" }).click();
  await tree
    .getByRole("button", { name: "Expandir Edificio principal (EDIFICIO)" })
    .press("Enter");
  await expect(
    tree.getByRole("link", { name: "Sala de reuniones (SALA_201)" }),
  ).toHaveAttribute("href", child);
  const list = page.getByRole("region", { name: "Lista de ubicaciones" });
  await expect(
    list.getByRole("row", { name: /Sala de reuniones.*Edificio principal/ }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);

  await page.goto(root);
  await page
    .getByRole("combobox", { name: "Estado", exact: true })
    .selectOption("INACTIVE");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "Desactiva las ubicaciones subordinadas" }),
  ).toBeVisible();
  await page.goto(child);
  await page
    .getByRole("combobox", { name: "Estado", exact: true })
    .selectOption("INACTIVE");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByText("SALA_201 · Sala · Inactiva")).toBeVisible();

  const context = await browser.newContext();
  try {
    const other = await context.newPage();
    await login(other, "foreign@example.test");
    await other.goto(child);
    await expect(
      other.getByRole("heading", { name: "Ubicación no disponible" }),
    ).toBeVisible();
    await other.goto("/locations/new");
    await expect(
      other.getByRole("heading", { name: "Acceso restringido" }),
    ).toBeVisible();
  } finally {
    await context.close();
  }
});
