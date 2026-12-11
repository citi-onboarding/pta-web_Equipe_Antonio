import { expect, test } from "@playwright/test";

import AxeBuilder from "./axe";
import { startSignedIn } from "./auth-session";
import { tabTo } from "./keyboard";

test("a seller assembles a sample order with the keyboard", async ({
  page,
}) => {
  await startSignedIn(page, "SELLER");
  await page.goto("/clientes/EX-C-9005");
  const create = page.getByRole("button", { name: "+ Novo pedido" });
  await expect(create).toBeEnabled();
  await tabTo(page, create);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/pedidos\/[0-9a-f-]+$/);
  await expect(
    page.getByRole("heading", { name: "Pedido em montagem" }),
  ).toBeVisible();
  await expect(page.getByRole("note")).toContainText("Dados de exemplo");

  const search = page.getByRole("searchbox", { name: "Buscar produto" });
  await search.fill("cabo");
  await expect(
    page.getByText("Cabo de demonstração", { exact: true }),
  ).toBeVisible();
  const quantity = page.getByRole("spinbutton", {
    name: "Quantidade para adicionar",
  });
  await quantity.fill("2");
  await expect(quantity).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Adicionar Cabo de demonstração" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("region", { name: "Resumo do pedido" }),
  ).toContainText("R$ 20,00");
  await expect(page.getByText("Para revisão", { exact: true })).toBeVisible();
});

for (const width of [390, 1280]) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`order editor is accessible at ${width} px in ${colorScheme}`, async ({
      page,
    }, testInfo) => {
      await startSignedIn(page, "SELLER");
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      await page.goto("/clientes/EX-C-9005");
      await page.getByRole("button", { name: "+ Novo pedido" }).click();
      await expect(
        page.getByRole("heading", { name: "Pedido em montagem" }),
      ).toBeVisible();
      await page
        .getByRole("searchbox", { name: "Buscar produto" })
        .fill("cabo");
      const add = page.getByRole("button", {
        name: "Adicionar Cabo de demonstração",
      });
      await expect(add).toBeVisible();
      const addQuantity = page.getByRole("spinbutton", {
        name: "Quantidade para adicionar",
      });
      await addQuantity.fill("2");
      await expect(addQuantity).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(add).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(
        page.getByText("Para revisão", { exact: true }),
      ).toBeVisible();
      const addMore = page.getByRole("button", {
        name: "Adicionado: Cabo de demonstração. Adicionar mais",
      });
      await expect(addMore).toHaveText("Adicionado ✓");
      await addQuantity.fill("0");
      await addQuantity.focus();
      await page.keyboard.press("Tab");
      await expect(addMore).toBeFocused();
      // Button swallows a click while disabled or busy, and the save that just
      // ended keeps it busy until the mutation settles.
      await expect(addMore).not.toHaveAttribute("aria-disabled", "true");
      await expect(addMore).not.toHaveAttribute("aria-busy", "true");
      await page.keyboard.press("Enter");
      await expect(page.getByRole("alert")).toHaveText(
        "Informe uma quantidade inteira de 1 a 9.999.",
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
      await page.screenshot({
        path: testInfo.outputPath(`order-editor-${width}-${colorScheme}.png`),
        fullPage: true,
      });

      const editQuantity = page.getByRole("spinbutton", {
        name: "Quantidade de EX-P-001",
      });
      // The quantity saves on its own: Enter saves at once, focus stays.
      await editQuantity.fill("3");
      await expect(editQuantity).toBeFocused();
      await page.keyboard.press("Enter");
      const summary = page.getByRole("region", { name: "Resumo do pedido" });
      await expect(summary).toContainText("R$ 30,00");
      await expect(editQuantity).toBeFocused();
      await expect(
        page.getByRole("button", { name: /^Atualizar/ }),
      ).toHaveCount(0);

      await page.keyboard.press("Tab");
      const remove = page.getByRole("button", {
        name: "Remover item: Cabo de demonstração",
      });
      await expect(remove).toBeFocused();
      await expect(remove).toHaveText("Remover item");
      await expect(remove).not.toHaveAttribute("aria-disabled", "true");
      await expect(remove).not.toHaveAttribute("aria-busy", "true");
      await page.keyboard.press("Enter");
      await expect(page.getByText("Nenhum item no pedido.")).toBeVisible();
      await expect(summary).toContainText("R$ 0,00");
    });
  }
}
