import { expect, test } from "@playwright/test";

import AxeBuilder from "./axe";
import {
  authPassword,
  authUsers,
  fulfillApi,
  installAuthApi,
  sessionStorageKey,
  startSignedIn,
  tokenFor,
} from "./auth-session";
import type { AuthRole } from "./auth-session";

const apiOrigin = "http://localhost:3001";
const landingByRole = {
  SELLER: "/clientes",
  MANAGER: "/painel",
  FINANCE: "/painel",
  ADMIN: "/usuarios",
} as const;
const menuByRole = {
  SELLER: [
    "Clientes",
    "Meus pedidos",
    "Triagem",
    "Documentos encaminhados",
    "Clientes em risco",
    "Clientes em atraso",
  ],
  MANAGER: [
    "Painel",
    "Métricas",
    "Pedidos",
    "Clientes",
    "Clientes em risco",
    "Triagem",
    "Documentos encaminhados",
    "Contratos",
    "Fila do financeiro",
  ],
  FINANCE: [
    "Clientes",
    "Pedidos",
    "Painel",
    "Fila do financeiro",
    "Documentos encaminhados",
  ],
  ADMIN: ["Usuários", "Carga do histórico", "Sincronização"],
} as const;
// The dashboard's level-1 heading greets by the hour in Recife.
const dashboardGreeting = /^(Bom dia|Boa tarde|Boa noite)$/;
const titleByRole = {
  SELLER: "Clientes",
  MANAGER: dashboardGreeting,
  FINANCE: dashboardGreeting,
  ADMIN: "Usuários",
} as const;

async function fillSignIn(
  page: import("@playwright/test").Page,
  email: string,
  password = authPassword,
) {
  await page.getByRole("textbox", { name: "E-mail" }).fill(email);
  await page.getByLabel("Senha", { exact: true }).fill(password);
}

async function expectNoHorizontalOverflow(
  page: import("@playwright/test").Page,
) {
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
}

async function expectAccessible(page: import("@playwright/test").Page) {
  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);
}

for (const role of Object.keys(authUsers) as AuthRole[]) {
  test(`signs in ${role} and restores the same menu after reload`, async ({
    page,
  }, testInfo) => {
    await installAuthApi(page);
    await page.goto("/entrar");
    await fillSignIn(page, authUsers[role].email);
    const loginRequest = page.waitForRequest(
      (request) =>
        request.url() === `${apiOrigin}/api/v1/auth/login` &&
        request.method() === "POST",
    );
    await page.getByRole("button", { name: "Entrar" }).click();
    expect((await loginRequest).headers()["authorization"]).toBeUndefined();

    await expect(page).toHaveURL(new RegExp(`${landingByRole[role]}$`));
    await expect(
      page.getByRole("heading", { level: 1, name: titleByRole[role] }),
    ).toBeVisible();
    await expect(
      page.getByRole("complementary").getByText(authUsers[role].email),
    ).toBeVisible();
    await expect(
      page
        .getByRole("navigation", { name: "Menu principal" })
        .getByRole("link"),
    ).toHaveText(menuByRole[role]);
    await page.screenshot({
      path: testInfo.outputPath(`${role.toLowerCase()}-home.png`),
    });

    await page.reload();
    await expect(page).toHaveURL(new RegExp(`${landingByRole[role]}$`));
    await expect(
      page.getByRole("complementary").getByText(authUsers[role].email),
    ).toBeVisible();
  });
}

test("direct sign-in and internal visits without a token stay public", async ({
  page,
}) => {
  await installAuthApi(page);
  await page.goto("/painel");
  await expect(page).toHaveURL(/\/entrar$/);
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Menu principal" }),
  ).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Sair" })).toHaveCount(0);
  await page.goto("/entrar");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`shows a focused 401 error at 390 px in ${colorScheme}`, async ({
    page,
  }, testInfo) => {
    await installAuthApi(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme });
    await page.goto("/entrar");
    await expectAccessible(page);
    await fillSignIn(page, authUsers.SELLER.email, "wrong-password");
    await page.getByRole("button", { name: "Entrar" }).click();

    const alert = page.getByRole("alert");
    await expect(alert).toHaveText("E-mail ou senha incorretos");
    await expect(alert).toBeFocused();
    await expect(page.getByRole("textbox", { name: "E-mail" })).toHaveValue(
      authUsers.SELLER.email,
    );
    await expect(page.getByLabel("Senha", { exact: true })).toHaveValue(
      "wrong-password",
    );
    await expect(page.getByLabel("Senha", { exact: true })).toHaveAttribute(
      "type",
      "password",
    );
    await expectNoHorizontalOverflow(page);
    await expectAccessible(page);
    await page.screenshot({
      path: testInfo.outputPath(`wrong-password-${colorScheme}.png`),
    });
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`makes Entrar the primary action in ${colorScheme}`, async ({
    page,
  }) => {
    await installAuthApi(page);
    await page.emulateMedia({ colorScheme });
    await page.goto("/entrar");

    const backgroundOf = (locator: import("@playwright/test").Locator) =>
      locator.evaluate((element) => getComputedStyle(element).backgroundColor);
    const button = await backgroundOf(
      page.getByRole("button", { name: "Entrar" }),
    );
    expect(button).toBe("rgb(76, 141, 255)");
    expect(button).not.toBe(
      await backgroundOf(page.getByRole("textbox", { name: "E-mail" })),
    );
    expect(button).not.toBe(
      await backgroundOf(page.getByLabel("Senha", { exact: true })),
    );
    await expectAccessible(page);
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  for (const theme of [null, "light"] as const) {
    test(`shows the DistriLux logo on a dark page at 390 px with a ${colorScheme} system and ${theme ?? "no"} theme chosen`, async ({
      page,
    }, testInfo) => {
      await installAuthApi(page);
      await page.addInitScript((choice) => {
        if (choice) localStorage.setItem("distrilux.theme", choice);
      }, theme);
      await page.setViewportSize({ width: 390, height: 844 });
      // The opening moves the logo to the middle; measure the settled layout.
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.goto("/entrar");

      const main = page.getByRole("main");
      await expect(main).toHaveCSS("background-color", "rgb(5, 8, 7)");
      await expect(main).toHaveCSS("color", "rgb(238, 242, 247)");
      await expect(main).toHaveCSS("color-scheme", "dark");
      const logo = page.getByRole("img", { name: "DistriLux", exact: true });
      await expect(logo).toBeVisible();
      await expect(logo).toHaveAttribute("viewBox", "0 0 291 58");
      await expect(logo.locator(".fill-ink")).toHaveCSS(
        "fill",
        "rgb(238, 242, 247)",
      );
      const logoBox = await logo.boundingBox();
      const headingBox = await page
        .getByRole("heading", { name: "Entrar" })
        .boundingBox();
      expect(logoBox?.width).toBeGreaterThanOrEqual(120);
      expect((logoBox?.width ?? 0) / (logoBox?.height ?? 1)).toBeCloseTo(
        291 / 58,
        1,
      );
      expect(logoBox?.y ?? 0).toBeLessThan(headingBox?.y ?? 0);
      await expectNoHorizontalOverflow(page);
      await expectAccessible(page);
      await page.screenshot({
        path: testInfo.outputPath(`sign-in-logo-390-${colorScheme}.png`),
      });
    });
  }
}

// The names and states of the scene's animations, all of them infinite.
function sceneMotion(page: import("@playwright/test").Page) {
  return page.evaluate(() =>
    document
      .getAnimations()
      .filter(
        (animation) =>
          animation instanceof CSSAnimation &&
          animation.animationName.startsWith("scene-"),
      )
      .map((animation) => ({
        state: animation.playState,
        endless: animation.effect?.getTiming().iterations === Infinity,
        // Only what the compositor moves by itself keeps the page light.
        properties: [
          ...new Set(
            (animation.effect as KeyframeEffect)
              .getKeyframes()
              .flatMap((frame) => Object.keys(frame)),
          ),
        ].filter(
          (name) =>
            ![
              "offset",
              "computedOffset",
              "easing",
              "composite",
              "transform",
              "opacity",
            ].includes(name),
        ),
      })),
  );
}

test("the scene moves until it is paused and resumes", async ({ page }) => {
  await installAuthApi(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/entrar");
  const pause = page.getByRole("button", { name: "Pausar animação" });
  await expect(pause).toBeVisible();

  const moving = await sceneMotion(page);
  expect(moving.length).toBeGreaterThanOrEqual(4);
  for (const animation of moving) {
    expect(animation).toEqual({
      state: "running",
      endless: true,
      properties: [],
    });
  }

  await pause.click();
  const resume = page.getByRole("button", { name: "Retomar animação" });
  await expect(resume).toBeVisible();
  const paused = await sceneMotion(page);
  expect(paused).toHaveLength(moving.length);
  expect(paused.every(({ state }) => state === "paused")).toBe(true);

  await resume.click();
  await expect(pause).toBeVisible();
  expect(
    (await sceneMotion(page)).every(({ state }) => state === "running"),
  ).toBe(true);
});

test("the scene is still from the start with reduced motion", async ({
  page,
}) => {
  await installAuthApi(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/entrar");
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();

  expect(await sceneMotion(page)).toEqual([]);
  await expect(
    page.getByRole("button", { name: "Pausar animação" }),
  ).toBeHidden();
});

test("shows a distinct focused 429 error", async ({ page }) => {
  await installAuthApi(page);
  await page.route("**/api/v1/auth/login", (route) =>
    fulfillApi(route, 429, { detail: "private rate-limit detail" }),
  );
  await page.goto("/entrar");
  await fillSignIn(page, authUsers.SELLER.email);
  await page.getByRole("button", { name: "Entrar" }).click();

  const alert = page.getByRole("alert");
  await expect(alert).toHaveText(
    "Muitas tentativas. Tente novamente em alguns minutos.",
  );
  await expect(alert).toBeFocused();
  await expect(page.getByLabel("Senha", { exact: true })).not.toHaveValue("");
  await expect(page.getByLabel("Senha", { exact: true })).toHaveAttribute(
    "type",
    "password",
  );
  await expect(page.getByText("private rate-limit detail")).toHaveCount(0);
});

for (const { width, colorScheme } of [
  { width: 390, colorScheme: "light" },
  { width: 1280, colorScheme: "dark" },
] as const) {
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    test(`keeps focus and pending state before successful sign-in at ${width} px in ${colorScheme} with ${reducedMotion}`, async ({
      page,
    }, testInfo) => {
      await installAuthApi(page);
      await page.setViewportSize({ width, height: 844 });
      await page.emulateMedia({ colorScheme, reducedMotion });
      let release: () => void = () => undefined;
      const pending = new Promise<void>((resolve) => {
        release = () => resolve();
      });
      await page.route("**/api/v1/auth/login", async (route) => {
        await pending;
        await fulfillApi(route, 200, {
          token: tokenFor("MANAGER"),
          user: authUsers.MANAGER,
        });
      });
      await page.goto("/entrar");
      await fillSignIn(page, authUsers.MANAGER.email);
      const button = page.getByRole("button", { name: "Entrar" });
      await button.focus();
      const click = button.click();
      try {
        const pendingButton = page.getByRole("button", { name: "Entrando…" });
        await expect(pendingButton).toBeVisible();
        await expect(pendingButton).toHaveAttribute("aria-disabled", "true");
        await expect(pendingButton).toBeFocused();
        const loadingMoves = await pendingButton.evaluate((element) =>
          element
            .getAnimations({ subtree: true })
            .some(
              (animation) =>
                animation instanceof CSSAnimation &&
                animation.animationName === "portal-loading" &&
                animation.playState === "running",
            ),
        );
        expect
          .soft(loadingMoves, "pending feedback animation")
          .toBe(reducedMotion === "no-preference");
        await expectNoHorizontalOverflow(page);
        await expectAccessible(page);
        await page.screenshot({
          path: testInfo.outputPath(`pending-${width}-${reducedMotion}.png`),
        });
      } finally {
        release();
      }
      await click;
      await expect(page).toHaveURL(/\/painel$/);
      await expect(
        page.getByRole("heading", { level: 1, name: dashboardGreeting }),
      ).toBeVisible();
      await expectNoHorizontalOverflow(page);
    });
  }
}

for (const width of [390, 1280]) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`shows an accessible unavailable session at ${width} px in ${colorScheme}`, async ({
      page,
    }, testInfo) => {
      await startSignedIn(page, "MANAGER");
      await page.route("**/api/v1/auth/me", (route) =>
        fulfillApi(route, 503, { detail: "private session detail" }),
      );
      await page.setViewportSize({ width, height: 844 });
      await page.emulateMedia({ colorScheme });
      await page.goto("/painel");

      const heading = page.getByRole("heading", {
        level: 1,
        name: "Não foi possível conectar ao portal agora.",
      });
      await expect(heading).toBeVisible();
      await expect(heading).toBeFocused();
      await expect(page.getByRole("alert")).toContainText(
        "Não foi possível conectar ao portal agora.",
      );
      await expect(
        page.getByRole("button", { name: "Tentar de novo" }),
      ).toBeVisible();
      await expect(page.getByText("private session detail")).toHaveCount(0);
      await expectNoHorizontalOverflow(page);
      await expectAccessible(page);
      await page.screenshot({
        path: testInfo.outputPath(`unavailable-${width}-${colorScheme}.png`),
      });
    });
  }
}

test("does not send a stale token with a new sign-in", async ({ page }) => {
  await installAuthApi(page);
  await page.route("**/api/v1/auth/me", (route) =>
    fulfillApi(route, 503, { title: "Service Unavailable" }),
  );
  await page.goto("/entrar");
  await page.evaluate(([key, token]) => sessionStorage.setItem(key, token), [
    sessionStorageKey,
    "stale-token",
  ] as const);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
  expect(
    await page.evaluate(
      (key) => sessionStorage.getItem(key),
      sessionStorageKey,
    ),
  ).toBe("stale-token");
  await fillSignIn(page, authUsers.MANAGER.email);
  const loginRequest = page.waitForRequest(
    (request) =>
      request.url() === `${apiOrigin}/api/v1/auth/login` &&
      request.method() === "POST",
  );
  await page.getByRole("button", { name: "Entrar" }).click();
  expect((await loginRequest).headers()["authorization"]).toBeUndefined();
  await expect(page).toHaveURL(/\/painel$/);
});

test("a new tab and browser context start without the tab's token", async ({
  page,
  context,
  browser,
}) => {
  await installAuthApi(page);
  await page.goto("/entrar");
  await fillSignIn(page, authUsers.MANAGER.email);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/painel$/);

  const newTab = await context.newPage();
  await newTab.goto("/painel");
  await expect(newTab).toHaveURL(/\/entrar$/);
  await newTab.close();

  const freshContext = await browser.newContext();
  try {
    const freshPage = await freshContext.newPage();
    await freshPage.goto("http://127.0.0.1:4173/painel");
    await expect(freshPage).toHaveURL(/\/entrar$/);
  } finally {
    await freshContext.close();
  }
});

test("keeps controls visible with keyboard focus and a 200% zoom equivalent", async ({
  page,
}) => {
  await installAuthApi(page);
  await page.setViewportSize({ width: 640, height: 800 });
  await page.goto("/entrar");
  for (const control of [
    page.getByRole("textbox", { name: "E-mail" }),
    page.getByLabel("Senha", { exact: true }),
    page.getByRole("button", { name: "Mostrar senha" }),
    page.getByRole("button", { name: "Entrar" }),
    page.getByRole("button", { name: "Pausar animação" }),
  ]) {
    await page.keyboard.press("Tab");
    await expect(control).toBeFocused();
    await expect(control).toHaveCSS("outline-style", "solid");
    await expect(control).toHaveCSS("outline-width", "2px");
    await expect(control).toHaveCSS("outline-color", "rgb(76, 141, 255)");
  }
  await expectNoHorizontalOverflow(page);
});
