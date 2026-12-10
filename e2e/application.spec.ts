import { expect, test } from "@playwright/test";

import AxeBuilder from "./axe";
import { startSignedIn } from "./auth-session";

test("renders an accessible seller home and follows the desktop menu", async ({
  page,
}) => {
  await startSignedIn(page);
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
  await expect(page).toHaveURL(/\/clientes$/);
  await expect(
    page.getByRole("combobox", { name: "Perfil da prévia" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { level: 1, name: "Clientes" }),
  ).toBeVisible();

  const menu = page.getByRole("navigation", { name: "Menu principal" });
  await expect(menu.getByRole("link")).toHaveText([
    "Clientes",
    "Meus pedidos",
    "Triagem",
    "Documentos encaminhados",
    "Clientes em risco",
    "Clientes em atraso",
  ]);
  await menu.getByRole("link", { name: "Triagem" }).click();
  await expect(page).toHaveURL(/\/triagem$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Triagem" }),
  ).toBeVisible();
  await menu.getByRole("link", { name: "Clientes em risco" }).click();
  await expect(page).toHaveURL(/\/clientes-em-risco$/);
  await page.reload();
  await expect(
    page.getByRole("heading", { level: 1, name: "Clientes em risco" }),
  ).toBeVisible();

  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();

  expect(accessibility.violations).toEqual([]);
});

test("opens the mobile navigation at 390 px", async ({ page }) => {
  await startSignedIn(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  const opener = page.getByRole("button", { name: "Abrir menu" });
  const drawer = page.getByRole("dialog", { name: "Menu" });
  await expect(drawer).toBeHidden();
  await opener.click();
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole("link")).toHaveText([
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

  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(opener).toBeFocused();
  await opener.click();
  await drawer.getByRole("link", { name: "Meus pedidos" }).click();
  await expect(drawer).toBeHidden();
  await expect(page).toHaveURL(/\/pedidos$/);
  await expect(
    page.getByRole("heading", { name: "Meus pedidos" }),
  ).toBeVisible();
});

test("serves an accessible Portuguese not-found page through the SPA fallback", async ({
  page,
}) => {
  await page.goto("/qualquer-coisa");

  await expect(
    page.getByRole("heading", { name: "Página não encontrada" }),
  ).toBeVisible();
  await expect(
    page.getByText("O endereço solicitado não existe."),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Voltar ao início" }),
  ).toBeVisible();

  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();

  expect(accessibility.violations).toEqual([]);

  await page.emulateMedia({ colorScheme: "dark" });
  const darkAccessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(darkAccessibility.violations).toEqual([]);
});

test("reports static asset health", async ({ request }) => {
  const response = await request.get("/health.json");

  expect(response.ok()).toBe(true);
  await expect(response.json()).resolves.toEqual({
    status: "ok",
    scope: "static-assets",
  });
});
