import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { startSignedIn } from "./auth-session";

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
  ).toHaveText(["Clientes", "Meus pedidos", "Triagem", "Clientes em risco"]);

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
