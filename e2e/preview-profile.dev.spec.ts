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

test("a new tab starts with the default seller", async ({ page, context }) => {
  await page.goto("/");
  await page
    .getByRole("combobox", { name: "Perfil da prévia" })
    .selectOption({ label: "Gerente" });
  await expect(page).toHaveURL(/\/painel$/);

  const newTab = await context.newPage();
  await newTab.goto("/");

  await expect(newTab).toHaveURL(/\/clientes$/);
  await expect(newTab.getByRole("banner").getByText("Patrícia")).toBeVisible();
  await expect(
    newTab.getByRole("combobox", { name: "Perfil da prévia" }),
  ).toHaveValue("SELLER");
  await expect(
    page.getByRole("combobox", { name: "Perfil da prévia" }),
  ).toHaveValue("MANAGER");
});
