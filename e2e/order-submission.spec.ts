import { expect, test, type Page, type TestInfo } from "@playwright/test";

import AxeBuilder from "./axe";
import { startSignedIn } from "./auth-session";
import { tabTo } from "./keyboard";

/** Opens a new sample draft and adds one product to it, all by keyboard. */
async function draftWith(
  page: Page,
  search: string,
  description: string,
  quantity: string,
) {
  await page.goto("/clientes/EX-C-9005");
  const create = page.getByRole("button", { name: "+ Novo pedido" });
  await expect(create).toBeEnabled();
  await tabTo(page, create);
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Pedido em montagem" }),
  ).toBeVisible();
  await page.getByRole("searchbox", { name: "Buscar produto" }).fill(search);
  const add = page.getByRole("button", { name: `Adicionar ${description}` });
  await expect(add).toBeVisible();
  const amount = page.getByRole("spinbutton", {
    name: "Quantidade para adicionar",
  });
  await amount.fill(quantity);
  await expect(amount).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(add).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(
    page.getByText(`${description} adicionado ao pedido.`),
  ).toBeAttached();
}

/** Ticks, by keyboard, that the lines to review were checked. */
async function confirmReview(page: Page) {
  const box = page.getByRole("checkbox", {
    name: "Revisei as linhas marcadas para revisão",
  });
  await tabTo(page, box);
  await page.keyboard.press("Space");
  await expect(box).toBeChecked();
}

/** Takes clicks: neither unavailable nor waiting for a save (busy). */
async function expectUsable(page: Page, name: string) {
  const button = page.getByRole("button", { name });
  await expect(button).not.toHaveAttribute("aria-disabled", "true");
  await expect(button).not.toHaveAttribute("aria-busy", "true");
  return button;
}

async function activate(page: Page, name: string) {
  const button = await expectUsable(page, name);
  await tabTo(page, button);
  await page.keyboard.press("Enter");
}

async function check(page: Page, testInfo: TestInfo, name: string) {
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(violations).toEqual([]);
  await page.screenshot({
    path: testInfo.outputPath(`${name}.png`),
    fullPage: true,
  });
}

for (const width of [390, 1280]) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`a seller sends sample orders at ${width} px in ${colorScheme}`, async ({
      page,
    }, testInfo) => {
      const dialogs: string[] = [];
      page.on("dialog", (dialog) => {
        dialogs.push(dialog.type());
        void dialog.dismiss();
      });
      // The retry after a send error waits 30 seconds; the test moves the
      // page's clock instead of waiting.
      await page.clock.install();
      await startSignedIn(page, "SELLER");
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      const focused = page.locator(":focus");

      await draftWith(page, "cabo", "Cabo de demonstração", "2");
      // A metre item is sent only after the seller says it was reviewed.
      await expect(
        page.getByRole("button", { name: "Enviar ao ERP" }),
      ).toHaveAttribute("aria-disabled", "true");
      await check(page, testInfo, "draft");
      await confirmReview(page);
      await activate(page, "Enviar ao ERP");
      await expect(focused).toContainText("Enviado ao ERP · nº 70002");
      await check(page, testInfo, "sent");

      await draftWith(page, "eletroduto", "Eletroduto de demonstração", "10");
      await activate(page, "Enviar ao ERP");
      await expect(
        page.getByRole("heading", { name: "Os preços mudaram" }),
      ).toBeFocused();
      await expect(page.getByText(/R\$\s18,90 → R\$\s19,40/)).toBeVisible();
      await check(page, testInfo, "price-review");
      await activate(page, "Confirmar preços e enviar");
      await expect(focused).toContainText("Enviado ao ERP · nº");

      await draftWith(page, "cabo", "Cabo de demonstração", "9999");
      await confirmReview(page);
      await activate(page, "Enviar ao ERP");
      await expect(focused).toContainText(
        /Bloqueado por crédito: disponível R\$\s[\d.]+,\d\d · pedido R\$\s99\.990,00 · passou R\$/,
      );
      await expect(
        page.getByRole("button", { name: "Enviar ao ERP" }),
      ).toHaveCount(0);
      await check(page, testInfo, "credit-block");

      await draftWith(page, "disjuntor", "Disjuntor de demonstração", "1");
      await activate(page, "Enviar ao ERP");
      await expect(focused).toContainText("Erro de envio");
      await expect(
        page.getByRole("button", { name: "Tentar de novo" }),
      ).toHaveAttribute("aria-disabled", "true");
      await expect(
        page.getByText("Aguarde alguns segundos para tentar de novo."),
      ).toBeVisible();
      await check(page, testInfo, "send-error");
      await page.clock.fastForward(30_000);
      await activate(page, "Tentar de novo");
      await expect(focused).toContainText("Enviado ao ERP · nº");
      await check(page, testInfo, "sent-after-retry");

      expect(dialogs).toEqual([]);
    });
  }
}
