import { expect, test, type Page } from "@playwright/test";

import AxeBuilder from "./axe";
import {
  authPassword,
  authUsers,
  openAccount,
  sessionStorageKey,
  startSignedIn,
} from "./auth-session";
import { tabTo } from "./keyboard";

const sampleNotice =
  "Dados de exemplo · os números reais entram quando o servidor estiver pronto";
const caption =
  "Busque um cliente para ver a ficha, o limite disponível e os títulos vencidos.";
const restriction = "Novo pedido indisponível: o cliente tem títulos vencidos.";
// Every link in the main area except the seller's contract notices (S3-10).
const resultLinks = (page: Page) =>
  page
    .getByRole("main")
    .getByRole("link")
    .filter({ hasNotText: /^Contrato / });

test("a seller searches and opens a sample record with the keyboard", async ({
  page,
}) => {
  const customerRequests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/api/v1/customers")) {
      customerRequests.push(request.url());
    }
  });
  await startSignedIn(page, "SELLER");
  await page.goto("/clientes");
  await expect(page.getByText(caption)).toBeVisible();
  await expect(page.getByText(sampleNotice, { exact: true })).toBeVisible();
  const search = page.getByRole("searchbox", { name: "Buscar cliente" });
  await search.fill("a");
  await expect(
    page.getByText("Digite ao menos 2 caracteres para buscar."),
  ).toBeVisible();
  await expect(resultLinks(page)).toHaveCount(0);
  await search.fill("pitanga");
  const customer = page.getByRole("link", {
    name: "Obras Pitanga Ltda",
    exact: true,
  });
  await expect(customer).toBeVisible();
  await expect(resultLinks(page)).toHaveCount(1);
  // The search stays in the tab's history entry, never in the address.
  await expect(page).toHaveURL(/\/clientes$/);
  expect(page.url()).not.toContain("pitanga");
  await tabTo(page, search, { backwards: true });
  // The sample searches come between the field and the results.
  for (const shortcut of ["Pitanga", "Elétrica", "Quila", "Ltda"]) {
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("button", { name: shortcut, exact: true }),
    ).toBeFocused();
  }
  await page.keyboard.press("Tab");
  await expect(customer).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/clientes\/EX-C-9001$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Obras Pitanga Ltda" }),
  ).toBeVisible();
  const credit = page.getByRole("region", { name: "Limite disponível" });
  for (const amount of ["50.000,00", "18.000,00", "6.000,00", "26.000,00"]) {
    await expect(credit).toContainText(amount);
  }
  await expect(page.getByText("12 dias", { exact: true })).toBeVisible();
  const order = page.getByRole("button", { name: "+ Novo pedido" });
  await expect(order).toHaveAttribute("aria-disabled", "true");
  await expect(order).toHaveAccessibleDescription(restriction);
  await page.getByRole("link", { name: "Voltar para Clientes" }).focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Atualizar" })).toBeFocused();
  // The polished header puts the history link next to the refresh.
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: /Ver histórico do cliente/ }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(order).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/clientes\/EX-C-9001$/);
  const storage = await page.evaluate(() => ({
    local: Object.keys(localStorage),
    session: Object.keys(sessionStorage),
  }));
  expect(storage).toEqual({
    local: ["distrilux.menu"],
    session: [sessionStorageKey],
  });
  // The back link returns to the same search, with its results.
  await page.getByRole("link", { name: "Voltar para Clientes" }).click();
  await expect(page).toHaveURL(/\/clientes$/);
  await expect(search).toHaveValue("pitanga");
  await expect(customer).toBeVisible();
  // So does the browser back button, with a clean address.
  await customer.click();
  await expect(page).toHaveURL(/\/clientes\/EX-C-9001$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/clientes$/);
  await expect(search).toHaveValue("pitanga");
  await expect(customer).toBeVisible();
  expect(page.url()).not.toContain("pitanga");
  await page.goto("/clientes/EX-C-9999");
  await expect(
    page.getByText("Você não tem acesso a este cliente."),
  ).toBeVisible();
  // The API answers 404 for a missing code and for another seller's customer.
  await page.goto("/clientes/C0000");
  await expect(
    page.getByText("Cliente não encontrado na sua carteira."),
  ).toBeVisible();
  expect(customerRequests).toEqual([]);
});

test("returning from a record puts the list back where it was", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await startSignedIn(page, "SELLER");
  await page.goto("/clientes");
  await page.getByRole("searchbox", { name: "Buscar cliente" }).fill("quila");
  const opened = page.getByRole("link", { name: "Ateliê Quila 15 Ltda" });
  await opened.scrollIntoViewIfNeeded();
  const listScroll = await page.evaluate(() => window.scrollY);
  expect(listScroll).toBeGreaterThan(0);
  const scrollY = () => page.evaluate(() => window.scrollY);

  await opened.click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Ateliê Quila 15 Ltda" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Voltar para Clientes" }).click();
  await expect(page).toHaveURL(/\/clientes$/);
  await expect(opened).toBeFocused();
  await expect.poll(scrollY).toBe(listScroll);
  await expect(opened).toBeInViewport();

  await opened.click();
  await expect(page).toHaveURL(/\/clientes\/EX-C-9114$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/clientes$/);
  await expect(opened).toBeFocused();
  await expect.poll(scrollY).toBe(listScroll);
  await expect(opened).toBeInViewport();
});

test("the next user's back button never shows the previous user's search", async ({
  page,
}) => {
  await startSignedIn(page, "SELLER");
  await page.goto("/clientes");
  const search = page.getByRole("searchbox", { name: "Buscar cliente" });
  await search.fill("pitanga");
  await page.getByRole("link", { name: "Obras Pitanga Ltda" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Obras Pitanga Ltda" }),
  ).toBeVisible();
  await (await openAccount(page)).click();
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();

  await page.getByLabel("E-mail").fill(authUsers.MANAGER.email);
  await page.getByLabel("Senha", { exact: true }).fill(authPassword);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/painel$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/clientes$/);
  await expect(search).toHaveValue("");
  const recent = page.getByRole("region", { name: "Recentes" });
  await expect(recent.getByRole("link")).toHaveText([
    "Comércio Bacurau Ltda",
    "Obras Pitanga Ltda",
    "Cabos Jatobá Ltda",
    "Ferragens Tiziu Ltda",
    "Instalações Murici Ltda",
  ]);
  await expect(page.getByRole("main").getByRole("link")).toHaveCount(5);
});

test("a manager sees the seller in customer results", async ({ page }) => {
  await startSignedIn(page, "MANAGER");
  await page.goto("/clientes");
  await expect(page.getByText(caption)).toBeVisible();
  await page.getByRole("searchbox").fill("pitanga");
  await expect(
    page.getByRole("link", { name: "Obras Pitanga Ltda" }),
  ).toBeVisible();
  await expect(
    page.getByText("Marina Teixeira", { exact: true }),
  ).toBeVisible();
});

test("a former seller sees only served titles without credit or order actions", async ({
  page,
}) => {
  await startSignedIn(page, "SELLER");
  await page.goto("/clientes");
  await page
    .getByRole("searchbox", { name: "Buscar cliente" })
    .fill("vagalume");
  await page.getByRole("link", { name: "Comercial Vagalume Ltda" }).click();
  await expect(
    page.getByText(/Este cliente agora é atendido por Nilo Serafim/),
  ).toBeVisible();
  await expect(
    page.getByText(/Você vê só os títulos do período em que o atendeu/),
  ).toBeVisible();
  const titles = page.getByRole("region", { name: "Títulos", exact: true });
  await expect(titles).toContainText("9900009");
  await expect(titles).toContainText("R$ 8.000,00");
  await expect(titles).toContainText(/Pago em \d{2}\/\d{2}\/\d{4}/);
  await expect(titles).not.toContainText("9900010");
  await expect(
    page.getByRole("region", { name: "Limite disponível" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Títulos vencidos" }),
  ).toHaveCount(0);
  await expect(page.getByRole("button", { name: "+ Novo pedido" })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("status").filter({ hasText: "Pedido bloqueado:" }),
  ).toHaveCount(0);
});

test("a blocked full record announces its reason above credit", async ({
  page,
}) => {
  await startSignedIn(page, "SELLER");
  await page.goto("/clientes/EX-C-9001");
  const banner = page
    .getByRole("status")
    .filter({ hasText: "Pedido bloqueado:" });
  await expect(
    banner.getByText("Pedido bloqueado: o cliente tem títulos vencidos."),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "+ Novo pedido" }),
  ).toHaveAccessibleDescription(restriction);
  const bannerBox = await banner.boundingBox();
  const creditBox = await page
    .getByRole("region", { name: "Limite disponível" })
    .boundingBox();
  expect(bannerBox).not.toBeNull();
  expect(creditBox).not.toBeNull();
  expect(bannerBox!.y).toBeLessThan(creditBox!.y);
});

for (const role of ["MANAGER", "FINANCE"] as const) {
  test(`${role} sees every title on a FULL record and the blocked banner on a blocked one`, async ({
    page,
  }) => {
    await startSignedIn(page, role);
    await page.goto("/clientes/EX-C-9009");
    const titles = page.getByRole("region", { name: "Títulos", exact: true });
    await expect(titles).toContainText("9900009");
    await expect(titles).toContainText("9900010");
    await expect(
      page.getByRole("region", { name: "Limite disponível" }),
    ).toBeVisible();
    await expect(
      page.getByText(/Você vê só os títulos do período/),
    ).toHaveCount(0);
    await page.goto("/clientes/EX-C-9001");
    await expect(
      page.getByRole("status").filter({ hasText: "Pedido bloqueado:" }),
    ).toContainText("o cliente tem títulos vencidos.");
  });
}

test("allowed and empty-title FULL records have no block banner", async ({
  page,
}) => {
  await startSignedIn(page, "SELLER");
  await page.goto("/clientes/EX-C-9010");
  await expect(
    page.getByRole("region", { name: "Títulos", exact: true }),
  ).toContainText("Nenhum título disponível.");
  await expect(
    page.getByRole("status").filter({ hasText: "Pedido bloqueado:" }),
  ).toHaveCount(0);
});

for (const width of [390, 1280]) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`recent and search badges are accessible at ${width} px in ${colorScheme}`, async ({
      page,
    }, testInfo) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      await startSignedIn(page, "SELLER");
      await page.goto("/clientes");

      const search = page.getByRole("searchbox", { name: "Buscar cliente" });
      const recent = page.getByRole("region", { name: "Recentes" });
      const pitanga = page.getByRole("region", { name: "Obras Pitanga Ltda" });
      await expect(recent.getByRole("link")).toHaveCount(5);
      await tabTo(page, search);
      const firstRecent = recent.getByRole("link").first();
      // The sample searches sit between the field and the recent list.
      await tabTo(page, firstRecent);
      await expect(firstRecent).toBeFocused();

      for (const view of ["recent", "search"]) {
        if (view === "search") {
          await search.fill("pit");
          await expect(recent).toHaveCount(0);
        }
        await expect(pitanga.getByText("Títulos vencidos")).toBeVisible();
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
          path: testInfo.outputPath(
            `customers-${view}-${width}-${colorScheme}.png`,
          ),
          fullPage: true,
        });
      }
    });

    test(`former seller record is accessible at ${width} px in ${colorScheme}`, async ({
      page,
    }, testInfo) => {
      await startSignedIn(page, "SELLER");
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      await page.goto("/clientes/EX-C-9009");
      await expect(
        page.getByRole("region", { name: "Títulos", exact: true }),
      ).toBeVisible();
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
        path: testInfo.outputPath(`former-seller-${width}-${colorScheme}.png`),
        fullPage: true,
      });
    });

    test(`customer pages are accessible at ${width} px in ${colorScheme}`, async ({
      page,
    }, testInfo) => {
      await startSignedIn(page, "SELLER");
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      await page.goto("/clientes");
      await page.getByRole("searchbox").fill("uirapuru");
      const customerLink = resultLinks(page);
      await expect(customerLink).toHaveCount(1);
      for (const screenName of ["list", "record"] as const) {
        if (screenName === "record") {
          await customerLink.click();
          await expect(
            page.getByRole("button", { name: "+ Novo pedido" }),
          ).toBeVisible();
          await expect(page.getByText(/Pedido bloqueado:/)).toBeVisible();
        }
        await expect(
          page.getByText(sampleNotice, { exact: true }),
        ).toBeVisible();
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
          path: testInfo.outputPath(
            `customers-${screenName}-${width}-${colorScheme}.png`,
          ),
          fullPage: true,
        });
      }
    });
  }
}

for (const width of [390, 1280]) {
  test(`a sample record is refreshed with the keyboard at ${width} px`, async ({
    page,
  }) => {
    const customerRequests: string[] = [];
    page.on("request", (request) => {
      if (new URL(request.url()).pathname.startsWith("/api/v1/customers")) {
        customerRequests.push(request.url());
      }
    });
    await startSignedIn(page, "SELLER");
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/clientes/EX-C-9001");
    await expect(page.getByText(/^Dados de \d{2}\/\d{2} às/)).toBeVisible();
    await page.getByRole("link", { name: "Voltar para Clientes" }).focus();
    await page.keyboard.press("Tab");
    const refresh = page.getByRole("button", { name: "Atualizar" });
    await expect(refresh).toBeFocused();
    await page.keyboard.press("Enter");
    // The record also announces why orders are blocked (S3-16).
    await expect(
      page
        .getByRole("main")
        .getByRole("status")
        .filter({ hasText: /^Atualizado/ }),
    ).toHaveText(/^Atualizado às \d{2}h\d{2}$/);
    await expect(refresh).toBeFocused();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    const accessibility = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(accessibility.violations).toEqual([]);
    expect(customerRequests).toEqual([]);
  });
}
