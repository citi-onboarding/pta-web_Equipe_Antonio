import { expect, test } from "@playwright/test";
import type { Page, TestInfo } from "@playwright/test";

import AxeBuilder from "./axe";
import { startSignedIn } from "./auth-session";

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

async function expectLinkedTabs(page: Page, selected: string) {
  for (const tab of await page.getByRole("tab").all()) {
    await expect(tab).toHaveCSS("font-family", /Saira/);
    await expect(tab).toHaveCSS("font-weight", "600");
  }
  const relationships = await page.getByRole("tab").evaluateAll((tabs) =>
    tabs.map((tab) => {
      const target = tab.getAttribute("aria-controls");
      const panels = Array.from(
        document.querySelectorAll("[role=tabpanel]"),
      ).filter((panel) => panel.id === target);
      const panel = panels.length === 1 ? panels[0] : null;
      return {
        label: tab.textContent?.trim(),
        linked: Boolean(
          panel && panel.getAttribute("aria-labelledby") === tab.id,
        ),
        hidden: panel?.hasAttribute("hidden"),
        tabIndex: panel?.getAttribute("tabindex"),
      };
    }),
  );
  expect(relationships).toEqual(
    ["Semana", "Clientes em atraso", "Evolução mensal"].map((label) => ({
      label,
      linked: true,
      hidden: label !== selected,
      tabIndex: label === selected ? "0" : "-1",
    })),
  );
}

test("a manager reads the week and the overdue list with the keyboard", async ({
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
    page.getByRole("heading", { level: 1, name: "Painel" }),
  ).toBeVisible();
  await expect(page.getByText(notice)).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Faturamento da semana" }),
  ).toContainText("R$");
  await expect(
    page.getByRole("region", { name: /^Semana anterior \(\d/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Clientes em atraso hoje" }),
  ).toContainText(/Posição em \d{2}\/\d{2}\/\d{4}/);
  await expectLinkedTabs(page, "Semana");
  await expect(
    page.getByRole("button", { name: "Próxima semana" }),
  ).toBeDisabled();

  const previousWeek = page.getByRole("button", { name: "Semana anterior" });
  await previousWeek.click();
  await expect(
    page.getByRole("button", { name: "Próxima semana" }),
  ).toBeEnabled();

  // From here the keyboard reaches each control from the one used before it,
  // so a control left out of the tab order fails the test.
  await expect(previousWeek).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("tabpanel", { name: "Semana" })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  const weekTab = page.getByRole("tab", { name: "Semana" });
  await expect(weekTab).toBeFocused();
  await page.keyboard.press("ArrowRight");
  const overdueTab = page.getByRole("tab", { name: "Clientes em atraso" });
  await expect(overdueTab).toBeFocused();
  await expect(overdueTab).toHaveAttribute("aria-selected", "true");
  await expectLinkedTabs(page, "Clientes em atraso");

  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("tabpanel", { name: "Clientes em atraso" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  const filter = page.getByRole("combobox", { name: "Vendedor" });
  await expect(filter).toBeFocused();
  await filter.selectOption("Otávio Ramos");
  await expect(page.getByRole("table").getByRole("button")).toHaveText([
    "Construtora Modelo S.A.",
  ]);
  await filter.selectOption("Todas as carteiras");
  await expect(filter).toBeFocused();

  await page.keyboard.press("Tab");
  const customer = page.getByRole("button", { name: "Elétrica Exemplo Ltda" });
  await expect(customer).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(customer).toHaveAttribute("aria-expanded", "true");
  await expect(
    page.getByRole("list", {
      name: "Títulos vencidos de Elétrica Exemplo Ltda",
    }),
  ).toContainText("37 dias de atraso");
  expect(requests).toEqual([]);
});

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

  await entries.first().focus();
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

      await page.getByRole("tab", { name: "Semana" }).focus();
      await page.keyboard.press("End");
      await expect(
        page.getByRole("tab", { name: "Evolução mensal" }),
      ).toBeFocused();
      await expectLinkedTabs(page, "Evolução mensal");
      const panel = page.getByRole("tabpanel", { name: "Evolução mensal" });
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

      await page.keyboard.press("Tab");
      await expect(panel).toBeFocused();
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

    test(`keeps the dashboard accessible at ${width} px in ${colorScheme}`, async ({
      page,
    }, testInfo) => {
      await startSignedIn(page, "MANAGER");
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      await page.goto("/painel");
      await expect(
        page.getByRole("region", { name: "Por vendedor" }),
      ).toBeVisible();

      await expectLinkedTabs(page, "Semana");
      await expectAccessible(page);
      await expectNoHorizontalScroll(page);
      await capture(
        page,
        testInfo,
        `dashboard-week-${width}-${colorScheme}.png`,
      );

      await page.getByRole("tab", { name: "Clientes em atraso" }).click();
      await page.getByRole("button", { name: "Elétrica Exemplo Ltda" }).click();
      await expect(
        page.getByRole("list", {
          name: "Títulos vencidos de Elétrica Exemplo Ltda",
        }),
      ).toBeVisible();

      await expectLinkedTabs(page, "Clientes em atraso");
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

test("opens the monthly dashboard for finance", async ({ page }) => {
  await startSignedIn(page, "FINANCE");
  await page.clock.setFixedTime(Date.UTC(2026, 11, 6, 15));
  await page.goto("/painel");
  await page.getByRole("tab", { name: "Evolução mensal" }).click();

  await expectLinkedTabs(page, "Evolução mensal");
  const panel = page.getByRole("tabpanel", { name: "Evolução mensal" });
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
