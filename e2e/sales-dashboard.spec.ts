import { expect, test } from "@playwright/test";
import type { Locator, Page, TestInfo } from "@playwright/test";

import AxeBuilder from "./axe";
import { startSignedIn } from "./auth-session";
import { tabTo } from "./keyboard";

// The preview build runs with VITE_SALES_DASHBOARD_SOURCE unset, so these
// tests see the labelled sample data and send no sales-dashboard request.
const notice =
  "Dados de exemplo · os números reais entram quando o servidor estiver pronto";

async function expectAccessible(page: Page) {
  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);
}

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);
}

async function capture(page: Page, testInfo: TestInfo, name: string) {
  await page.screenshot({ path: testInfo.outputPath(name), fullPage: true });
}

const greeting = /^(Bom dia|Boa tarde|Boa noite)$/;

/** The thirteen weekly bars, oldest first. */
function weekBars(page: Page) {
  return page
    .getByRole("region", { name: "Faturamento semana a semana" })
    .getByRole("group", { name: "Semanas do gráfico" })
    .getByRole("button");
}

/**
 * Presses Tab a few times and checks the focus never reaches the page behind
 * the window. Past its last control the browser may move the focus to its
 * own interface, which leaves the document body active.
 */
async function expectFocusTrappedIn(page: Page, dialog: Locator) {
  for (let press = 0; press < 12; press += 1) {
    await page.keyboard.press("Tab");
    expect(
      await dialog.evaluate(
        (element) =>
          element.contains(document.activeElement) ||
          document.activeElement === document.body,
      ),
    ).toBe(true);
  }
}

test("a manager reads the weeks and the details with the keyboard", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/v1/sales-dashboard/")) {
      requests.push(request.url());
    }
  });
  await startSignedIn(page, "MANAGER");
  await page.goto("/painel");

  await expect(
    page.getByRole("heading", { level: 1, name: greeting }),
  ).toBeVisible();
  await expect(page.getByText(notice)).toBeVisible();
  const bars = weekBars(page);
  await expect(bars).toHaveCount(13);
  await expect(bars.last()).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByText(/^Faixa normal: metade central das 12 semanas anteriores/),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: /^Faturamento · semana de / }),
  ).toContainText("R$");
  await expect(
    page.getByRole("region", { name: "Hoje · em atraso" }),
  ).toContainText("vencidos");
  await expect(page.getByRole("tab")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Semanas seguintes" }),
  ).toHaveAttribute("aria-disabled", "true");

  // The bars are one keyboard stop: arrows move, Enter selects.
  await tabTo(page, bars.last());
  await page.keyboard.press("ArrowLeft");
  await expect(bars.nth(11)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(bars.nth(11)).toHaveAttribute("aria-pressed", "true");
  await expect(bars.last()).toHaveAttribute("aria-pressed", "false");
  const selectedName = await bars.nth(11).getAttribute("aria-label");
  const selectedRange = /^Semana de (.+?),/.exec(selectedName ?? "")?.[1];
  await expect(
    page.getByRole("region", {
      name: `Faturamento · semana de ${selectedRange}`,
    }),
  ).toBeVisible();

  const analysisCard = page.getByRole("region", { name: "Análise de vendas" });
  const seeAnalysis = analysisCard.getByRole("button", { name: "Ver tudo" });
  await tabTo(page, seeAnalysis);
  await page.keyboard.press("Enter");
  const analysis = page.getByRole("dialog", { name: "Análise de vendas" });
  await expect(analysis).toBeVisible();
  await expect(
    analysis.getByRole("list", { name: "Por estado" }),
  ).toBeVisible();
  await expectFocusTrappedIn(page, analysis);
  await page.keyboard.press("Escape");
  await expect(analysis).toBeHidden();
  await expect(seeAnalysis).toBeFocused();

  const seeList = page
    .getByRole("region", { name: "Hoje · em atraso" })
    .getByRole("button", { name: "Ver lista" });
  await tabTo(page, seeList);
  await page.keyboard.press("Enter");
  const overdue = page.getByRole("dialog", { name: "Clientes em atraso" });
  await expect(overdue).toBeVisible();
  const filter = overdue.getByRole("combobox", { name: "Vendedor" });
  await tabTo(page, filter);
  await filter.selectOption("Otávio Ramos");
  const names = overdue.locator("tbody tr > td:first-child");
  await expect(names).toHaveText(["Construtora Modelo S.A."]);
  await filter.selectOption("Todas as carteiras");
  await expect(filter).toBeFocused();

  await page.keyboard.press("Tab");
  const receivables = overdue.getByRole("button", {
    name: "Ver títulos de Elétrica Exemplo Ltda",
  });
  await expect(receivables).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(receivables).toHaveAttribute("aria-expanded", "true");
  await expect(
    overdue.getByRole("list", {
      name: "Títulos vencidos de Elétrica Exemplo Ltda",
    }),
  ).toContainText("37 dias de atraso");
  await overdue.getByRole("button", { name: "Fechar" }).click();
  await expect(overdue).toBeHidden();
  await expect(seeList).toBeFocused();
  expect(requests).toEqual([]);
});

for (const reducedMotion of ["reduce", "no-preference"] as const) {
  test(`grows a window from its card only without reduced motion (${reducedMotion})`, async ({
    page,
  }) => {
    await startSignedIn(page, "MANAGER");
    await page.emulateMedia({ reducedMotion });
    await page.goto("/painel");

    await page
      .getByRole("region", { name: "Análise de vendas" })
      .getByRole("button", { name: "Ver tudo" })
      .click();
    const dialog = page.getByRole("dialog", { name: "Análise de vendas" });
    await expect(dialog).toBeVisible();
    const animations = await dialog.evaluate(
      (element) => element.getAnimations().length,
    );
    expect(animations).toBe(reducedMotion === "reduce" ? 0 : 1);
  });
}

test("a seller opens their overdue list from the menu", async ({ page }) => {
  await startSignedIn(page, "SELLER");
  await page.goto("/");

  await page
    .getByRole("navigation", { name: "Menu principal" })
    .getByRole("link", { name: "Clientes em atraso" })
    .click();

  await expect(page).toHaveURL(/\/clientes-em-atraso$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Clientes em atraso" }),
  ).toBeVisible();
  await expect(page.getByText(notice)).toBeVisible();
  await expect(
    page.getByText(/^Cobrança · situação em \d{2}\/\d{2}$/),
  ).toBeVisible();
  await expect(
    page.getByText(
      /^2 clientes da sua carteira têm títulos vencidos, somando R\$\s[\d.]+,\d{2}\. O atraso mais antigo vem primeiro\.$/,
    ),
  ).toBeVisible();
  const entries = page
    .getByRole("list", { name: "Clientes em atraso" })
    .getByRole("button");
  await expect(entries).toHaveText([
    "Elétrica Exemplo Ltda",
    "Materiais Fictícios ME",
  ]);
  await expect(entries.first()).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("columnheader")).toHaveCount(0);
  await expect(page.getByRole("combobox")).toHaveCount(0);

  await tabTo(page, entries.first());
  await page.keyboard.press("Enter");
  await expect(entries.first()).toHaveAttribute("aria-expanded", "true");
  await expect(
    page.getByRole("list", {
      name: "Títulos vencidos de Elétrica Exemplo Ltda",
    }),
  ).toContainText(
    /Título \d+ · venceu em \d{2}\/\d{2}\/\d{4} \(há \d+ dias?\)/,
  );
});

test("a seller's overdue entry shows a single focus ring, around the whole row", async ({
  page,
}) => {
  await startSignedIn(page, "SELLER");
  await page.goto("/clientes-em-atraso");

  const entry = page
    .getByRole("list", { name: "Clientes em atraso" })
    .getByRole("button")
    .first();
  await expect(entry).toBeVisible();
  // Tab from the top of the page, as a keyboard user does.
  for (let step = 0; step < 40; step += 1) {
    await page.keyboard.press("Tab");
    if (await entry.evaluate((node) => node === document.activeElement)) break;
  }
  await expect(entry).toBeFocused();
  await expect(entry).toHaveCSS("outline-style", "none");
  expect(
    await entry.evaluate((node) => {
      const ring = getComputedStyle(node, "::after");
      return [ring.outlineStyle, ring.outlineWidth];
    }),
  ).toEqual(["solid", "2px"]);
});

test("a manager who types the seller's overdue address sees the no-access page", async ({
  page,
}) => {
  await startSignedIn(page, "MANAGER");
  await page.goto("/clientes-em-atraso");

  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Você não tem acesso a esta página",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 1, name: "Clientes em atraso" }),
  ).toHaveCount(0);
});

for (const width of [390, 1280] as const) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`keeps the monthly dashboard accessible at ${width} px in ${colorScheme}`, async ({
      page,
    }, testInfo) => {
      await startSignedIn(page, "MANAGER");
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      await page.clock.setFixedTime(Date.UTC(2026, 11, 6, 15));
      await page.goto("/painel");

      const panel = page.getByRole("region", { name: "Evolução mensal" });
      const months = panel.getByRole("group", { name: "Meses do gráfico" });
      const december = months.getByRole("button", {
        name: /^dez\/2026, parcial,/,
      });
      const march = months.getByRole("button", { name: /^mar\/2026,/ });
      await expect(months.getByRole("button")).toHaveCount(24);
      // Bring the chart into the page viewport without moving its horizontal scrollport.
      await panel.evaluate((element) => {
        window.scrollTo({
          top: element.getBoundingClientRect().top + window.scrollY,
        });
      });
      await expect(december).toBeInViewport({ ratio: 0.9 });
      expect(
        await december.evaluate(
          (element) => element.getBoundingClientRect().width,
        ),
      ).toBeGreaterThanOrEqual(24);
      await expectNoHorizontalScroll(page);
      await expect(page.getByText(notice)).toBeVisible();

      // The months are one stop in the tab order, on the newest month.
      await december.focus();
      await page.keyboard.press("Shift+Tab");
      await expect(december).not.toBeFocused();
      await page.keyboard.press("Tab");
      await expect(december).toBeFocused();
      await page.keyboard.press("Home");
      const january = months.getByRole("button", { name: /^jan\/2025,/ });
      await expect(january).toBeFocused();
      await expect(january).toBeInViewport({ ratio: 0.9 });
      await page.keyboard.press("End");
      await expect(december).toBeFocused();
      for (let index = 0; index < 9; index += 1) {
        await page.keyboard.press("ArrowLeft");
      }
      await expect(march).toBeFocused();
      await expect(march).toBeInViewport({ ratio: 0.9 });
      await page.keyboard.press("Enter");

      await expect(
        panel.getByRole("heading", { name: /^mar\/2026: R\$/ }),
      ).toBeVisible();
      await expect(
        panel.getByRole("region", { name: "Por vendedor" }),
      ).toContainText("Lívia Prado");
      await expect(
        panel.getByRole("region", { name: "Por categoria de produto" }),
      ).toContainText("Cabos");
      await expect(march).toHaveAttribute("aria-pressed", "true");
      await expect(march).toBeFocused();
      await expect(march).toHaveCSS("outline-offset", "-2px");
      await expectAccessible(page);
      await expectNoHorizontalScroll(page);
      await capture(
        page,
        testInfo,
        `dashboard-monthly-${width}-${colorScheme}.png`,
      );
    });

    test(`keeps the dashboard and its windows accessible at ${width} px in ${colorScheme}`, async ({
      page,
    }, testInfo) => {
      await startSignedIn(page, "MANAGER");
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      await page.goto("/painel");
      await expect(weekBars(page)).toHaveCount(13);
      await expect(
        page
          .getByRole("region", { name: "Clientes em atraso" })
          .getByRole("list", { name: "Clientes em atraso" }),
      ).toBeVisible();

      // The newest week starts in view, even where the bars scroll.
      await expect(weekBars(page).last()).toBeInViewport({ ratio: 0.9 });
      await tabTo(page, weekBars(page).last());
      await page.keyboard.press("End");
      await expect(weekBars(page).last()).toBeFocused();
      await expect(weekBars(page).last()).toHaveCSS("outline-offset", "-2px");
      await expectAccessible(page);
      await expectNoHorizontalScroll(page);
      await capture(page, testInfo, `dashboard-${width}-${colorScheme}.png`);

      await page
        .getByRole("region", { name: "Análise de vendas" })
        .getByRole("button", { name: "Ver tudo" })
        .click();
      const analysis = page.getByRole("dialog", { name: "Análise de vendas" });
      await analysis
        .getByRole("combobox", { name: "Vendedor" })
        .selectOption("Lívia Prado");
      await expect(analysis.getByText("em destaque")).toBeVisible();
      await expectAccessible(page);
      await expectNoHorizontalScroll(page);
      await capture(
        page,
        testInfo,
        `dashboard-analysis-${width}-${colorScheme}.png`,
      );
      await page.keyboard.press("Escape");
      await expect(analysis).toBeHidden();

      await page
        .getByRole("region", { name: "Clientes em atraso" })
        .getByRole("button", { name: "Ver tudo" })
        .click();
      const overdue = page.getByRole("dialog", { name: "Clientes em atraso" });
      await overdue
        .getByRole("button", { name: "Ver títulos de Elétrica Exemplo Ltda" })
        .click();
      await expect(
        overdue.getByRole("list", {
          name: "Títulos vencidos de Elétrica Exemplo Ltda",
        }),
      ).toBeVisible();
      await expectAccessible(page);
      await expectNoHorizontalScroll(page);
      await capture(
        page,
        testInfo,
        `dashboard-overdue-${width}-${colorScheme}.png`,
      );
    });

    test(`keeps the seller's overdue list accessible at ${width} px in ${colorScheme}`, async ({
      page,
    }, testInfo) => {
      await startSignedIn(page, "SELLER");
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      await page.goto("/clientes-em-atraso");
      await page.getByRole("button", { name: "Elétrica Exemplo Ltda" }).click();
      await expect(
        page.getByRole("list", {
          name: "Títulos vencidos de Elétrica Exemplo Ltda",
        }),
      ).toBeVisible();

      await expectAccessible(page);
      await expectNoHorizontalScroll(page);
      await capture(
        page,
        testInfo,
        `seller-overdue-${width}-${colorScheme}.png`,
      );
    });
  }
}

test("opens the dashboard for finance", async ({ page }) => {
  await startSignedIn(page, "FINANCE");
  await page.clock.setFixedTime(Date.UTC(2026, 11, 6, 15));
  await page.goto("/painel");

  await expect(
    page.getByRole("heading", { level: 1, name: greeting }),
  ).toBeVisible();
  await expect(weekBars(page)).toHaveCount(13);
  const panel = page.getByRole("region", { name: "Evolução mensal" });
  await expect(
    panel.getByRole("img", { name: /faturamento mensal/i }),
  ).toBeVisible();
  await panel.getByRole("button", { name: /^nov\/2026,/ }).click();
  await expect(
    panel.getByText(
      "Categoria disponível só até set/2026: os itens dos pedidos do ERP ainda não são copiados",
    ),
  ).toBeVisible();
  await expect(page.getByText(notice)).toBeVisible();
});
