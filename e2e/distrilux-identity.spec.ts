import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

import AxeBuilder from "./axe";
import { installAuthApi, openAccount, startSignedIn } from "./auth-session";

// The dashboard's level-1 heading greets by the hour in Recife.
const dashboardGreeting = /^(Bom dia|Boa tarde|Boa noite)$/;

const visualRoutes = [
  { path: "/clientes", role: "SELLER", heading: "Clientes" },
  {
    path: "/clientes/EX-C-9001",
    role: "SELLER",
    heading: "Obras Pitanga Ltda",
  },
  { path: "/pedidos", role: "SELLER", heading: "Meus pedidos" },
  { path: "/triagem", role: "SELLER", heading: "Triagem" },
  {
    path: "/triagem/3b7e1c52-9a04-4d6b-8f21-5c0e7a91d001",
    role: "SELLER",
    heading: "Resultado da triagem",
  },
  { path: "/clientes-em-risco", role: "SELLER", heading: "Clientes em risco" },
  {
    path: "/clientes-em-atraso",
    role: "SELLER",
    heading: "Clientes em atraso",
  },
  { path: "/painel", role: "MANAGER", heading: dashboardGreeting },
  { path: "/clientes-em-risco", role: "MANAGER", heading: "Clientes em risco" },
  {
    path: "/clientes/EX-C-9001",
    role: "MANAGER",
    heading: "Obras Pitanga Ltda",
  },
  { path: "/clientes", role: "MANAGER", heading: "Clientes" },
  { path: "/pedidos", role: "MANAGER", heading: "Pedidos" },
  { path: "/triagem", role: "MANAGER", heading: "Triagem" },
  { path: "/painel", role: "FINANCE", heading: dashboardGreeting },
  { path: "/clientes", role: "FINANCE", heading: "Clientes" },
  { path: "/pedidos", role: "FINANCE", heading: "Pedidos" },
  { path: "/contratos", role: "MANAGER", heading: "Contratos" },
  {
    path: "/fila-do-financeiro",
    role: "FINANCE",
    heading: "Fila do financeiro",
  },
  { path: "/usuarios", role: "ADMIN", heading: "Usuários" },
  {
    path: "/carga-do-historico",
    role: "ADMIN",
    heading: "Carga do histórico",
  },
  { path: "/sincronizacao", role: "ADMIN", heading: "Sincronização" },
] as const;

// Each address once, with the heading of the first role listed for it. A role
// listed further down looks up its own heading.
const protectedRoutes = new Map<string, string | RegExp>();
for (const { path, heading } of visualRoutes) {
  if (!protectedRoutes.has(path)) protectedRoutes.set(path, heading);
}
const accessDeniedHeading = "Você não tem acesso a esta página";

const roleRoutes = [
  {
    role: "SELLER",
    allowed: [
      "/clientes",
      "/pedidos",
      "/triagem",
      "/clientes-em-risco",
      "/clientes-em-atraso",
    ],
  },
  {
    role: "MANAGER",
    allowed: [
      "/clientes",
      "/pedidos",
      "/triagem",
      "/painel",
      "/clientes-em-risco",
      "/contratos",
      "/fila-do-financeiro",
    ],
  },
  {
    role: "FINANCE",
    allowed: ["/clientes", "/pedidos", "/painel", "/fila-do-financeiro"],
  },
  {
    role: "ADMIN",
    allowed: ["/usuarios", "/carga-do-historico", "/sincronizacao"],
  },
] as const;

const specialVisualRoutes = [
  {
    path: "/entrar",
    role: "SELLER",
    heading: "Pedidos, crédito e carteira no mesmo lugar.",
  },
  { path: "/qualquer-coisa", role: "SELLER", heading: "Página não encontrada" },
  {
    path: "/painel",
    role: "SELLER",
    heading: accessDeniedHeading,
  },
] as const;

async function expectVisualContract(page: Page, colorScheme: "light" | "dark") {
  const title = page.getByRole("heading", { level: 1 }).first();
  const titleFont = await title.evaluate(
    (element) => getComputedStyle(element).fontFamily,
  );
  expect(titleFont).toContain("Saira");

  const background = await page.evaluate(
    () => getComputedStyle(document.body).backgroundColor,
  );
  expect(background).toBe(
    colorScheme === "light" ? "rgb(255, 255, 255)" : "rgb(6, 8, 12)",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await expectNoAccessibilityViolations(page);
  // Axe cannot measure text over the dots and glows of the page, so it is
  // measured again over the plain colors.
  const plain = await page.addStyleTag({
    content: "* { background-image: none !important; }",
  });
  await expectNoAccessibilityViolations(page);
  await plain.evaluate((element) => element.parentNode?.removeChild(element));
}

async function expectNoAccessibilityViolations(page: Page) {
  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);
}

for (const { role, allowed } of roleRoutes) {
  test(`${role} keeps access to the same routes`, async ({ page }) => {
    await startSignedIn(page, role);

    for (const [path, defaultHeading] of protectedRoutes) {
      await page.goto(path);
      const canOpen = allowed.some(
        (allowedPath) =>
          path === allowedPath || path.startsWith(`${allowedPath}/`),
      );
      const roleHeading = visualRoutes.find(
        (route) => route.path === path && route.role === role,
      )?.heading;
      await expect(
        page.getByRole("heading", {
          level: 1,
          name: canOpen ? (roleHeading ?? defaultHeading) : accessDeniedHeading,
        }),
      ).toBeVisible();
    }
  });
}

test("every protected route redirects a signed-out visitor", async ({
  page,
}) => {
  await installAuthApi(page);

  for (const path of ["/", ...protectedRoutes.keys()]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/entrar$/);
    await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
  }
});

test("updates the rendered customer search when the system scheme and width change", async ({
  page,
}) => {
  await startSignedIn(page, "SELLER");
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/clientes");

  const search = page.getByRole("searchbox", { name: "Buscar cliente" });
  await expect(search).toBeVisible();
  for (const { width, colorScheme, placeholder } of [
    { width: 1280, colorScheme: "light", placeholder: "rgb(75, 85, 99)" },
    { width: 390, colorScheme: "dark", placeholder: "rgb(163, 173, 187)" },
    { width: 1280, colorScheme: "light", placeholder: "rgb(75, 85, 99)" },
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme });
    await expectVisualContract(page, colorScheme);
    const paint = await search.evaluate((element) => {
      const style = getComputedStyle(element, "::placeholder");
      return { color: style.color, opacity: style.opacity };
    });
    expect(paint).toEqual({ color: placeholder, opacity: "1" });
    const signOut = await openAccount(page);
    await expect(signOut).toHaveCSS("border-top-color", "rgb(107, 117, 131)");
    await expect(signOut).toHaveCSS("font-family", /Saira/);
    if (width === 390) {
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog", { name: "Menu" })).toBeHidden();
    }
  }
});

for (const width of [390, 1280] as const) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(
      "router error renders accessibly at " + width + " px in " + colorScheme,
      async ({ page }, testInfo) => {
        await startSignedIn(page);
        // Force an unexpected browser API failure inside the protected route.
        await page.addInitScript(() => {
          const NativeChannel = window.BroadcastChannel;
          window.BroadcastChannel = class extends NativeChannel {
            constructor(name: string) {
              if (name === "distrilux-session") {
                throw new DOMException(
                  "Channel unavailable",
                  "InvalidStateError",
                );
              }
              super(name);
            }
          };
        });
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme });
        await page.goto("/clientes");
        await expect(
          page.getByRole("heading", {
            name: "Não foi possível abrir esta página",
          }),
        ).toBeVisible();
        await expectVisualContract(page, colorScheme);
        await page.screenshot({
          path: testInfo.outputPath(
            "router-error-" + width + "-" + colorScheme + ".png",
          ),
          fullPage: true,
        });
      },
    );
  }
}

for (const { path, role, heading } of visualRoutes) {
  for (const width of [390, 1280] as const) {
    for (const colorScheme of ["light", "dark"] as const) {
      test(`${role} ${path} renders accessibly at ${width} px in ${colorScheme}`, async ({
        page,
      }, testInfo) => {
        await startSignedIn(page, role);
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme });
        await page.goto(path);
        await expect(
          page.getByRole("heading", { level: 1, name: heading }),
        ).toBeVisible();

        await expectVisualContract(page, colorScheme);
        await page.screenshot({
          path: testInfo.outputPath(
            `identity-${role}-${path.replaceAll("/", "-") || "home"}-${width}-${colorScheme}.png`,
          ),
          fullPage: true,
        });
      });
    }
  }
}

for (const { path, role, heading } of specialVisualRoutes) {
  for (const width of [390, 1280] as const) {
    for (const colorScheme of ["light", "dark"] as const) {
      test(`special ${path} renders accessibly at ${width} px in ${colorScheme}`, async ({
        page,
      }, testInfo) => {
        if (path === "/entrar") {
          await installAuthApi(page);
        } else {
          await startSignedIn(page, role);
        }
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme });
        await page.goto(path);
        await expect(
          page.getByRole("heading", { level: 1, name: heading }),
        ).toBeVisible();

        await expectVisualContract(page, colorScheme);
        await page.screenshot({
          path: testInfo.outputPath(
            `identity-${path.replaceAll("/", "-") || "home"}-${width}-${colorScheme}.png`,
          ),
          fullPage: true,
        });
      });
    }
  }
}

async function signInBoxes(page: Page, width: number, height: number) {
  await installAuthApi(page);
  await page.setViewportSize({ width, height });
  await page.goto("/entrar");
  // The opening moves the logo to the middle; measure the settled layout.
  await page.getByRole("button", { name: "Pular abertura" }).click();
  await expect(page.getByRole("main")).toHaveAttribute("data-intro", "done");
  const boxOf = async (name: string, locator: Locator) => {
    const box = await locator.boundingBox();
    expect(box, name).not.toBeNull();
    const { x, y, width: boxWidth, height: boxHeight } = box!;
    return { left: x, top: y, right: x + boxWidth, bottom: y + boxHeight };
  };
  const main = page.getByRole("main");
  return {
    logo: await boxOf(
      "logo",
      main.getByRole("img", { name: "DistriLux", exact: true }),
    ),
    headline: await boxOf("headline", main.getByRole("heading", { level: 1 })),
    card: await boxOf("card", main.getByRole("form", { name: "Entrar" })),
    scene: await boxOf("scene", main.locator("[data-paused]")),
    truck: await boxOf("truck", main.locator("[data-layer='truck']")),
    pause: await boxOf(
      "pause",
      main.getByRole("button", { name: "Pausar animação" }),
    ),
    page: await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      height: document.documentElement.scrollHeight,
    })),
  };
}

for (const width of [390, 768] as const) {
  test(`stacks the sign-in form over the scene at ${width} px`, async ({
    page,
  }) => {
    const { logo, card, headline, scene, pause, ...boxes } = await signInBoxes(
      page,
      width,
      900,
    );

    expect(boxes.page.width).toBe(width);
    expect(Math.abs(card.left - (width - card.right))).toBeLessThanOrEqual(1);
    expect(logo.bottom).toBeLessThanOrEqual(card.top);
    expect(card.bottom).toBeLessThanOrEqual(headline.top);
    expect(headline.bottom).toBeLessThanOrEqual(scene.top);
    expect(scene.left).toBe(0);
    expect(scene.right).toBe(width);
    expect(Math.abs(scene.bottom - boxes.page.height)).toBeLessThanOrEqual(1);
    expect(pause.bottom).toBeLessThanOrEqual(scene.bottom);
  });
}

for (const { width, height } of [
  { width: 1024, height: 768 },
  { width: 1280, height: 600 },
  { width: 1707, height: 726 },
] as const) {
  test(`puts the sign-in card beside the headline at ${width} px`, async ({
    page,
  }) => {
    const { logo, card, headline, scene, truck, pause, ...boxes } =
      await signInBoxes(page, width, height);

    expect(boxes.page.width).toBe(width);
    expect(Math.abs(card.top - (height - card.bottom))).toBeLessThanOrEqual(1);
    expect(card.top).toBeGreaterThan(0);
    expect(Math.abs(card.right - card.left - 470)).toBeLessThanOrEqual(1);
    expect(headline.right).toBeLessThanOrEqual(card.left);
    expect(logo.left).toBe(headline.left);
    expect(logo.bottom).toBeLessThanOrEqual(headline.top);
    // The scene takes the bottom of the window, behind the card, and leaves
    // the headline clear of the truck.
    expect(scene.left).toBe(0);
    expect(scene.right).toBe(width);
    expect(Math.abs(scene.bottom - height)).toBeLessThanOrEqual(1);
    expect(headline.bottom).toBeLessThan(truck.top);
    expect(pause.top).toBeGreaterThanOrEqual(card.bottom);
  });
}

test("paints customer results with the card surface and blue links", async ({
  page,
}) => {
  await startSignedIn(page, "SELLER");
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/clientes");
  await page.getByRole("searchbox", { name: "Buscar cliente" }).fill("Pitanga");

  const result = page.getByRole("region", { name: "Obras Pitanga Ltda" });
  await expect(result).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(result).toHaveCSS("border-top-color", "rgb(205, 212, 221)");
  const link = result.getByRole("link", { name: "Obras Pitanga Ltda" });
  await expect(link).toHaveCSS("color", "rgb(10, 79, 214)");

  await link.click();
  // The way back is a faded pill with the page name, without an arrow.
  const back = page
    .getByRole("main")
    .getByRole("link", { name: "Voltar para Clientes" });
  await expect(back).toHaveCSS("color", "rgb(75, 85, 99)");
  await expect(back.locator("svg")).toHaveCount(0);
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`portal entry, results and controls respect ${reducedMotion}`, async ({
    page,
  }) => {
    const expectMotion = reducedMotion === "no-preference";
    await startSignedIn(page, "SELLER");
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.emulateMedia({
      reducedMotion,
      colorScheme: expectMotion ? "light" : "dark",
    });
    await page.goto("/clientes");

    const main = page.getByRole("main");
    const search = main.getByRole("searchbox", { name: "Buscar cliente" });
    await expect(search).toBeVisible();
    const entryAnimation = await main.evaluate(
      (element) => getComputedStyle(element).animationName,
    );
    expect
      .soft(entryAnimation !== "none", "screen entry animation")
      .toBe(expectMotion);

    const current = page.getByRole("link", { name: "Clientes", exact: true });
    await expect(current).toHaveAttribute("aria-current", "page");
    await search.fill("Pitanga");
    const result = main.getByRole("region", { name: "Obras Pitanga Ltda" });
    await expect(result).toBeVisible();
    const listAnimation = await result.evaluate(
      (element) => getComputedStyle(element).animationName,
    );
    expect
      .soft(listAnimation !== "none", "result entry animation")
      .toBe(expectMotion);

    const signOut = await openAccount(page);
    // The click on the account left the focus there. Only the keyboard shows
    // the focus ring.
    await page.keyboard.press("Tab");
    await expect(signOut).toBeFocused();
    await expect(signOut).toHaveCSS("outline-style", "solid");
    const hasButtonTransition = await signOut.evaluate((element) => {
      const { transitionDuration, transitionProperty } =
        getComputedStyle(element);
      return (
        transitionProperty !== "none" &&
        transitionDuration
          .split(",")
          .some((duration) => Number.parseFloat(duration) > 0)
      );
    });
    expect(hasButtonTransition, "button interaction transition").toBe(
      expectMotion,
    );

    await expectVisualContract(page, expectMotion ? "light" : "dark");

    // Completing the visual press must not move the button off the pointer.
    const bounds = await signOut.boundingBox();
    expect(bounds).not.toBeNull();
    const { x, y, width } = bounds!;
    await page.mouse.move(x + width / 2, y + 0.5);
    await page.mouse.down();
    await signOut.evaluate(async (element) => {
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => resolve());
      });
      for (const animation of element.getAnimations()) animation.finish();
    });
    await page.mouse.up();
    await expect(page).toHaveURL(/\/entrar$/);
  });
}
