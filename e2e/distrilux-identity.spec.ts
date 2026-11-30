import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

import { installAuthApi, startSignedIn } from "./auth-session";

const visualRoutes = [
  { path: "/clientes", role: "SELLER", heading: "Clientes" },
  { path: "/clientes/C9001", role: "SELLER", heading: "Obras Pitanga Ltda" },
  { path: "/pedidos", role: "SELLER", heading: "Meus pedidos" },
  { path: "/triagem", role: "SELLER", heading: "Triagem" },
  { path: "/clientes-em-risco", role: "SELLER", heading: "Clientes em risco" },
  {
    path: "/clientes-em-atraso",
    role: "SELLER",
    heading: "Clientes em atraso",
  },
  { path: "/painel", role: "MANAGER", heading: "Painel" },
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
  { path: "/entrar", role: "SELLER", heading: "Entrar no portal" },
  { path: "/qualquer-coisa", role: "SELLER", heading: "Página não encontrada" },
  {
    path: "/painel",
    role: "SELLER",
    heading: "Você não tem acesso a esta página",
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
  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);
}

for (const { role, allowed } of roleRoutes) {
  test(`${role} keeps access to the same routes`, async ({ page }) => {
    await startSignedIn(page, role);

    for (const { path, heading } of visualRoutes) {
      await page.goto(path);
      const expectedHeading =
        path === "/pedidos" && role !== "SELLER" ? "Pedidos" : heading;
      if (
        (allowed as readonly string[]).some(
          (allowedPath) =>
            path === allowedPath || path.startsWith(`${allowedPath}/`),
        )
      ) {
        await expect(
          page.getByRole("heading", { level: 1, name: expectedHeading }),
        ).toBeVisible();
      } else {
        await expect(
          page.getByRole("heading", {
            level: 1,
            name: "Você não tem acesso a esta página",
          }),
        ).toBeVisible();
      }
    }
  });
}

for (const { path, role, heading } of visualRoutes) {
  for (const width of [390, 1280] as const) {
    for (const colorScheme of ["light", "dark"] as const) {
      test(`${path} renders accessibly at ${width} px in ${colorScheme}`, async ({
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
