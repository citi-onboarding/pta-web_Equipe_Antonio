import { expect, test } from "@playwright/test";

import AxeBuilder from "./axe";
import { startSignedIn } from "./auth-session";

// The dashboard's level-1 heading greets by the hour in Recife.
const dashboardGreeting = /^(Bom dia|Boa tarde|Boa noite)$/;

test("a restricted address keeps the seller menu and offers a way home", async ({
  page,
}) => {
  await startSignedIn(page);
  await page.goto("/usuarios");

  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Você não tem acesso a esta página",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Menu principal" }).getByRole("link"),
  ).toHaveText([
    "Clientes",
    "Meus pedidos",
    "Triagem",
    "Documentos encaminhados",
    "Clientes em risco",
    "Clientes em atraso",
  ]);

  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);

  await page.getByRole("link", { name: "Ir para a página inicial" }).click();
  await expect(page).toHaveURL(/\/clientes$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Clientes" }),
  ).toBeVisible();
});

test("a seller who types the dashboard address sees the no-access page", async ({
  page,
}) => {
  await startSignedIn(page, "SELLER");
  await page.goto("/painel");

  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Você não tem acesso a esta página",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 1, name: dashboardGreeting }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("navigation", { name: "Menu principal" }).getByRole("link"),
  ).toHaveText([
    "Clientes",
    "Meus pedidos",
    "Triagem",
    "Documentos encaminhados",
    "Clientes em risco",
    "Clientes em atraso",
  ]);
  await expect(
    page.getByRole("link", { name: "Ir para a página inicial" }),
  ).toHaveAttribute("href", "/clientes");
});

test("a manager opens the dashboard address", async ({ page }) => {
  await startSignedIn(page, "MANAGER");
  await page.goto("/painel");

  await expect(
    page.getByRole("heading", { level: 1, name: dashboardGreeting }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Você não tem acesso a esta página" }),
  ).toHaveCount(0);
});

for (const width of [390, 1280]) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`keeps the no-access page accessible at ${width} px in ${colorScheme}`, async ({
      page,
    }, testInfo) => {
      await startSignedIn(page, "SELLER");
      await page.setViewportSize({ width, height: 844 });
      await page.emulateMedia({ colorScheme });
      await page.goto("/painel");

      await expect(
        page.getByRole("heading", {
          level: 1,
          name: "Você não tem acesso a esta página",
        }),
      ).toBeVisible();
      const accessibility = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect(accessibility.violations).toEqual([]);
      await page.screenshot({
        path: testInfo.outputPath(`no-access-${width}-${colorScheme}.png`),
      });
    });
  }
}
