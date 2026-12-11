import { test, expect, type Page } from "@playwright/test";
import pg from "pg";
import { encode, decode } from "next-auth/jwt";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";
import { databasePoolConfig } from "../../src/db/connection";

// Keep generated passwords out of Playwright's locator action logs on failure.
async function enterPassword(page: Page) {
  await page
    .getByLabel("Contraseña", { exact: true })
    .evaluate((input, value) => {
      const setter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )?.set;
      if (!setter) throw new Error("Campo de contraseña no disponible.");
      setter.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }, process.env.E2E_PASSWORD!);
}

test.beforeAll(() => {
  if (
    process.env.BITACORA_E2E_ISOLATED !== "true" ||
    !process.env.E2E_PASSWORD
  ) {
    throw new Error("Ejecuta npm run test:e2e para usar una DB temporal.");
  }
});

test("login, sesión, logout, revocación y diseño responsive", async ({
  page,
  context,
}, testInfo) => {
  const email = `${testInfo.project.name}@example.test`;
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText("Vista general", { exact: true })).toHaveCount(0);
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  await expect(
    page.getByRole("heading", { name: "Inicia sesión" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("login.png") });
  await page.getByLabel("Correo electrónico").focus();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Contraseña", { exact: true })).toBeFocused();

  await page
    .getByRole("button", { name: "Iniciar sesión", exact: true })
    .click();
  await expect(
    page.getByText("Introduce un correo electrónico válido."),
  ).toBeVisible();
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill("wrong-password");
  let releaseRequest!: () => void;
  const pendingRequest = new Promise<void>((resolve) => {
    releaseRequest = resolve;
  });
  await page.route(
    "**/api/auth/callback/credentials",
    async (route) => {
      await pendingRequest;
      await route.continue();
    },
    { times: 1 },
  );
  await page
    .getByRole("button", { name: "Iniciar sesión", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Comprobando…" }),
  ).toBeDisabled();
  releaseRequest();
  await expect(
    page.getByRole("alert").filter({ hasText: "No se pudo iniciar sesión" }),
  ).toContainText("No se pudo iniciar sesión");
  await page.screenshot({ path: testInfo.outputPath("login-error.png") });

  await enterPassword(page);
  await page
    .getByRole("button", { name: "Iniciar sesión", exact: true })
    .click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(
    page.getByRole("heading", { name: "Vista general" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Vista general" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("dashboard.png") });
  const beforeLogout = await context.cookies();
  const sessionCookie = beforeLogout.find((cookie) =>
    cookie.name.endsWith("next-auth.session-token"),
  );
  expect(sessionCookie?.httpOnly).toBe(true);
  expect(sessionCookie?.sameSite).toBe("Lax");
  const sessionResponse = await context.request.get("/api/auth/session");
  const session = await sessionResponse.json();
  expect(session.user.email).toBe(email);
  expect(JSON.stringify(session)).not.toMatch(
    /passwordHash|sessionId|access_token|refresh_token/,
  );

  await page
    .getByRole("button", { name: "Cerrar sesión", exact: true })
    .click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);
  await context.addCookies(beforeLogout);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);
  expect(
    await (await context.request.get("/api/auth/session")).json(),
  ).not.toHaveProperty("user");
  expect(errors).toEqual([]);
});

test("rechaza cookies manipuladas y vencidas y valida el estado en servidor", async ({
  page,
  context,
}, testInfo) => {
  const email = `${testInfo.project.name}@example.test`;
  await page.goto("/login?callbackUrl=https://evil.example");
  await page.getByLabel("Correo electrónico").fill(email);
  await enterPassword(page);
  await page
    .getByRole("button", { name: "Iniciar sesión", exact: true })
    .click();
  await expect(page).toHaveURL(/\/dashboard$/);
  const cookies = await context.cookies();
  const cookie = cookies.find((entry) =>
    entry.name.endsWith("next-auth.session-token"),
  )!;
  await context.addCookies([{ ...cookie, value: "tampered-token" }]);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);

  const claims = await decode({
    token: cookie.value,
    secret: process.env.AUTH_SECRET!,
  });
  const expired = await encode({
    token: claims!,
    secret: process.env.AUTH_SECRET!,
    maxAge: -60,
  });
  await context.addCookies([{ ...cookie, value: expired }]);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);

  await context.addCookies([cookie]);
  const database = new PrismaClient({
    adapter: new PrismaPg(databasePoolConfig("DATABASE_URL")),
    log: [],
  });
  try {
    await database.user.update({
      where: { email },
      data: { status: "INACTIVE" },
    });
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login$/);
    // B06 must revoke sessions atomically when changing user status; this test
    // restores only its isolated fixture, never an application user.
    await database.user.update({
      where: { email },
      data: { status: "ACTIVE" },
    });
    await database.authSession.updateMany({
      where: { id: claims!.sessionId as string },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login$/);
  } finally {
    await database.$disconnect();
  }
});

test("logout no anuncia éxito si falla la revocación persistida", async ({
  page,
  context,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop",
    "La prueba de fallo de persistencia se ejecuta una vez.",
  );
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill("desktop@example.test");
  await enterPassword(page);
  await page
    .getByRole("button", { name: "Iniciar sesión", exact: true })
    .click();
  await expect(page).toHaveURL(/\/dashboard$/);
  const cookie = (await context.cookies()).find((entry) =>
    entry.name.endsWith("next-auth.session-token"),
  )!;
  const claims = await decode({
    token: cookie.value,
    secret: process.env.AUTH_SECRET!,
  });
  const locker = new pg.Client(databasePoolConfig("DIRECT_URL"));
  await locker.connect();
  try {
    await locker.query("BEGIN");
    await locker.query(
      'SELECT "id" FROM "AuthSession" WHERE "id" = $1 FOR UPDATE',
      [claims!.sessionId],
    );
    await page
      .getByRole("button", { name: "Cerrar sesión", exact: true })
      .click();
    await expect(
      page
        .getByRole("alert")
        .filter({ hasText: "No se pudo cerrar la sesión" }),
    ).toContainText("No se pudo cerrar la sesión", { timeout: 20000 });
    const retained = (await context.cookies()).find((entry) =>
      entry.name.endsWith("next-auth.session-token"),
    );
    // The provider may renew a token when refreshing its session, but must not
    // clear the cookie or claim logout while persistence is unavailable.
    expect(retained?.value.length).toBeGreaterThan(0);
    await expect(page).toHaveURL(/\/dashboard$/);
    await locker.query("ROLLBACK");
    await page
      .getByRole("button", { name: "Cerrar sesión", exact: true })
      .click();
    await expect(page).toHaveURL(/\/login$/);
    await context.addCookies([cookie]);
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login$/);
  } finally {
    await locker.query("ROLLBACK");
    await locker.end();
  }
});

test("los endpoints sensibles rechazan POST sin CSRF y de otros orígenes", async ({
  request,
}, testInfo) => {
  const crossOrigin = await request.post("/api/auth/signout", {
    headers: { origin: "https://evil.example" },
    form: { csrfToken: "forged", callbackUrl: "/login", json: "true" },
  });
  expect(crossOrigin.status()).toBe(403);
  const withoutCsrf = await request.post("/api/auth/callback/credentials", {
    form: {
      email: `${testInfo.project.name}@example.test`,
      password: process.env.E2E_PASSWORD!,
      json: "true",
    },
  });
  expect(withoutCsrf.headers()["set-cookie"] ?? "").not.toContain(
    "next-auth.session-token",
  );
  expect(
    await (await request.get("/api/auth/session")).json(),
  ).not.toHaveProperty("user");
});
