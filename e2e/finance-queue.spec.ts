import { expect, test, type Page, type TestInfo } from "@playwright/test";

import AxeBuilder from "./axe";
import { startSignedIn } from "./auth-session";
import { tabTo } from "./keyboard";

const customer = "Elétrica Zimbro Ltda";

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
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.screenshot({
    path: testInfo.outputPath(`${name}.png`),
    fullPage: true,
  });
}

/** Opens a button by keyboard, as the reviewer script asks. */
async function press(page: Page, name: string) {
  const button = page.getByRole("button", { name });
  await expect(button).not.toHaveAttribute("aria-disabled", "true");
  // A busy button ignores the key on purpose, for instance while items save.
  await expect(button).not.toHaveAttribute("aria-busy", "true");
  await button.focus();
  await page.keyboard.press("Enter");
}

/** Goes to a menu entry inside the portal, never by a new page load. */
async function openMenuLink(page: Page, name: string) {
  const opener = page.getByRole("button", { name: "Abrir menu" });
  if (await opener.isVisible()) {
    await opener.click();
    await page
      .getByRole("dialog", { name: "Menu" })
      .getByRole("link", { name })
      .click();
    return;
  }
  await page.getByRole("complementary").getByRole("link", { name }).click();
}

/** Opens a new sample draft with a quantity the sample limit blocks. */
async function blockedDraft(page: Page) {
  await page.goto("/clientes/EX-C-9005");
  const create = page.getByRole("button", { name: "+ Novo pedido" });
  await expect(create).toBeEnabled();
  await tabTo(page, create);
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Pedido em montagem" }),
  ).toBeVisible();
  await page.getByRole("searchbox", { name: "Buscar produto" }).fill("cabo");
  const add = page.getByRole("button", {
    name: "Adicionar Cabo de demonstração",
  });
  await expect(add).toBeVisible();
  await page
    .getByRole("spinbutton", { name: "Quantidade para adicionar" })
    .fill("9999");
  await add.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByText("Cabo de demonstração adicionado ao pedido."),
  ).toBeVisible();
  await page
    .getByRole("checkbox", {
      name: "Revisei as linhas marcadas para revisão",
    })
    .check();
  await press(page, "Enviar ao ERP");
  await expect(
    page.getByText(/^Bloqueado por crédito: disponível/),
  ).toBeVisible();
}

for (const width of [390, 1280]) {
  for (const colorScheme of ["light", "dark"] as const) {
    const variant = `at ${width} px in ${colorScheme}`;

    test(`a finance user reads, refuses and finds the refusal ${variant}`, async ({
      page,
    }, testInfo) => {
      const dialogs: string[] = [];
      page.on("dialog", (dialog) => {
        dialogs.push(dialog.type());
        void dialog.dismiss();
      });
      await startSignedIn(page, "FINANCE");
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });

      await page.goto("/fila-do-financeiro");
      await expect(
        page.getByRole("heading", { level: 1, name: "Fila do financeiro" }),
      ).toBeVisible();
      await expect(page.getByText(customer, { exact: true })).toBeVisible();
      // The card holds the same data the table row held.
      const card = page.getByRole("article", { name: customer });
      await expect(card.getByText(/^EX-C-9007 · \S/)).toBeVisible();
      await expect(card.getByRole("term")).toHaveText([
        "Limite",
        "Total",
        "Disponível",
        "Passou",
        "Justificativa",
      ]);
      await expect(card.getByRole("definition")).toHaveText([
        /^R\$\s60\.000,00$/,
        /^R\$\s33\.800,00$/,
        /^R\$\s32\.000,00$/,
        /^R\$\s1\.800,00\s*·\s*3% do limite$/,
        "Análise de crédito solicitada.",
      ]);
      await expect(
        card.getByText(/^Espera há \d+ (minutos?|horas?|dias?)$/),
      ).toBeVisible();
      await expect(card.locator("time")).toHaveText(
        /^\d{2}\/\d{2} às \d{2}h\d{2}$/,
      );
      await expect(
        card.getByRole("link", { name: `Ver pedido de ${customer}` }),
      ).toHaveAttribute("href", /^\/pedidos\/[\da-f-]+$/);
      await expect(page.getByText("2 pedidos aguardando")).toBeVisible();
      await check(page, testInfo, "queue");

      await press(page, `Aprovar pedido de ${customer}`);
      await expect(
        page.getByRole("textbox", { name: "Quem autorizou (opcional)" }),
      ).toBeVisible();
      await check(page, testInfo, "approve-panel");
      await press(page, "Cancelar");

      await press(page, `Recusar pedido de ${customer}`);
      await expect(
        page.getByRole("textbox", { name: "Motivo da recusa" }),
      ).toBeVisible();
      await check(page, testInfo, "reject-panel");
      await page.getByRole("textbox", { name: "Motivo da recusa" }).fill("ok");
      await press(page, "Confirmar recusa");
      await expect(
        page.getByText(
          "Escreva o motivo da recusa, com pelo menos 10 caracteres.",
        ),
      ).toBeVisible();
      await check(page, testInfo, "reject-error");

      await page
        .getByRole("textbox", { name: "Motivo da recusa" })
        .fill("Cliente com título vencido há 40 dias");
      await press(page, "Confirmar recusa");
      await expect(
        page.getByText(`Pedido de ${customer} recusado.`),
      ).toBeVisible();
      await expect(page.getByText("1 pedido aguardando")).toBeVisible();
      await check(page, testInfo, "rejected-result");

      // In-app navigation only: a new page load would drop the sample store.
      await openMenuLink(page, "Pedidos");
      await page
        .getByRole("link", { name: new RegExp(`Ver pedido de ${customer}`) })
        .click();
      await expect(
        page.getByText(
          "Recusado pelo financeiro: Cliente com título vencido há 40 dias",
        ),
      ).toBeVisible();
      await check(page, testInfo, "rejected-order");

      expect(dialogs).toEqual([]);
    });

    test(`a finance user approves by keyboard ${variant}`, async ({
      page,
    }, testInfo) => {
      await startSignedIn(page, "FINANCE");
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });

      await page.goto("/fila-do-financeiro");
      await expect(page.getByText(customer, { exact: true })).toBeVisible();
      await press(page, `Aprovar pedido de ${customer}`);
      await page
        .getByRole("textbox", { name: "Quem autorizou (opcional)" })
        .fill("Diretoria – Rafael");
      await press(page, "Confirmar aprovação");

      await expect(
        page.getByText(/aprovado e enviado ao ERP · nº 70002/),
      ).toBeVisible();
      // The order leaves the queue; the notice above still names the customer.
      await expect(page.getByText(customer, { exact: true })).toHaveCount(0);
      await check(page, testInfo, "approved-result");
    });

    test(`a finance user opens a waiting order from the queue ${variant}`, async ({
      page,
    }, testInfo) => {
      await startSignedIn(page, "FINANCE");
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });

      await page.goto("/fila-do-financeiro");
      const link = page.getByRole("link", {
        name: `Ver pedido de ${customer}`,
      });
      await expect(link).toHaveText("Ver pedido");
      await link.click();

      await expect(page).toHaveURL(/\/pedidos\/[^/]+$/);
      await expect(
        page.getByRole("heading", { level: 1, name: "Pedido" }),
      ).toBeVisible();
      await expect(
        page.getByRole("status").filter({
          hasText: "O financeiro vai aprovar ou recusar este pedido.",
        }),
      ).toContainText("Aguardando financeiro");
      // The order page decides nothing: the decisions stay in the queue.
      await expect(
        page.getByRole("button", {
          name: /^(Aprovar|Recusar|Confirmar|Encaminhar ao financeiro|Enviar)/,
        }),
      ).toHaveCount(0);
      await check(page, testInfo, "queue-order");
    });

    test(`S3-12 an over-ceiling order stays rejectable ${variant}`, async ({
      page,
    }, testInfo) => {
      await startSignedIn(page, "FINANCE");
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      await page.goto("/fila-do-financeiro");

      const eligible = page.getByRole("article", { name: customer });
      await expect(
        eligible.getByRole("button", { name: /^Aprovar/ }),
      ).toBeEnabled();
      const over = page.getByRole("article").filter({
        has: page
          .getByRole("note")
          .filter({ hasText: "Precisa da diretoria: passa 32% do limite" }),
      });
      await expect(over.getByText(/·\s*32% do limite$/)).toBeVisible();
      await expect(over.getByRole("button", { name: /^Aprovar/ })).toHaveCount(
        0,
      );
      const reject = over.getByRole("button", { name: /^Recusar/ });
      await expect(reject).toBeEnabled();
      await check(page, testInfo, "approval-ceiling");
      await reject.focus();
      await page.keyboard.press("Enter");
      await expect(
        over.getByRole("textbox", { name: "Motivo da recusa" }),
      ).toBeVisible();
      await check(page, testInfo, "over-ceiling-reject");
    });

    test(`S3-12 a seller returns a credit-blocked order ${variant}`, async ({
      page,
    }, testInfo) => {
      await startSignedIn(page, "SELLER");
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });

      await blockedDraft(page);
      const back = page.getByRole("button", { name: "Voltar ao rascunho" });
      await expect(back).toBeEnabled();
      await check(page, testInfo, "return-action");
      await back.focus();
      await page.keyboard.press("Enter");

      await expect(
        page.getByRole("heading", { name: "Pedido em montagem" }),
      ).toBeVisible();
      await expect(
        page.getByText(/Bloqueado por crédito\s*→\s*Rascunho/),
      ).toBeVisible();
      await expect(
        page.getByText(/^Bloqueado por crédito: disponível/),
      ).toHaveCount(0);
      await expect(
        page.getByText("O número que vale é o do envio."),
      ).toBeVisible();
      await expect(back).toHaveCount(0);
      await check(page, testInfo, "returned-draft");
    });

    test(`a seller forwards a blocked sample order ${variant}`, async ({
      page,
    }, testInfo) => {
      await startSignedIn(page, "SELLER");
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });

      await blockedDraft(page);
      await press(page, "Encaminhar ao financeiro");
      await expect(
        page.getByRole("textbox", { name: "Justificativa" }),
      ).toBeVisible();
      await check(page, testInfo, "forward-panel");

      await page.getByRole("textbox", { name: "Justificativa" }).fill("ok");
      await press(page, "Enviar ao financeiro");
      await expect(
        page.getByText("Escreva pelo menos 10 caracteres."),
      ).toBeVisible();
      await check(page, testInfo, "forward-error");

      await page
        .getByRole("textbox", { name: "Justificativa" })
        .fill("Cliente paga os títulos na sexta");
      await press(page, "Enviar ao financeiro");
      await expect(
        page.getByText("O financeiro vai aprovar ou recusar este pedido."),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Encaminhar ao financeiro" }),
      ).toHaveCount(0);
      // The blocked-send alert of this page is gone: the order moved on.
      await expect(
        page.getByText(/^Bloqueado por crédito: disponível/),
      ).toHaveCount(0);
      await check(page, testInfo, "forward-waiting");
    });
  }
}

test("a manager sees the queue in the menu and opens it", async ({ page }) => {
  await startSignedIn(page, "MANAGER");
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");

  await page
    .getByRole("complementary")
    .getByRole("link", { name: "Fila do financeiro" })
    .click();

  await expect(page).toHaveURL(/\/fila-do-financeiro$/);
  await expect(page.getByText(customer, { exact: true })).toBeVisible();
});

for (const role of ["SELLER", "ADMIN"] as const) {
  test(`a ${role.toLowerCase()} who types the queue address sees the no-access page`, async ({
    page,
  }) => {
    await startSignedIn(page, role);
    await page.goto("/fila-do-financeiro");

    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Você não tem acesso a esta página",
      }),
    ).toBeVisible();
    await expect(page.getByText(customer)).toHaveCount(0);
    await expect(
      page
        .getByRole("navigation", { name: "Menu principal" })
        .getByRole("link", {
          name: "Fila do financeiro",
        }),
    ).toHaveCount(0);
  });
}
