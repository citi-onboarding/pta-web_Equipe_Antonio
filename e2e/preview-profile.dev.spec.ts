import { expect, test } from "@playwright/test";

test("selecting Gerente opens Fernanda's dashboard and survives a reload", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/clientes$/);

  const profile = page.getByRole("combobox", { name: "Perfil da prévia" });
  await profile.selectOption({ label: "Gerente" });

  const header = page.getByRole("banner");
  await expect(page).toHaveURL(/\/painel$/);
  await expect(
    page.getByRole("heading", { name: "Painel", level: 1 }),
  ).toBeVisible();
  await expect(header.getByText("Fernanda")).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Menu principal" }).getByRole("link"),
  ).toHaveText([
    "Clientes",
    "Pedidos",
    "Triagem",
    "Painel",
    "Clientes em risco",
    "Contratos",
  ]);

  await page.reload();

  await expect(page).toHaveURL(/\/painel$/);
  await expect(header.getByText("Fernanda")).toBeVisible();
  await expect(profile).toHaveValue("MANAGER");
});
