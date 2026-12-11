import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

import AxeBuilder from "./axe";
import { startSignedIn } from "./auth-session";
import { stepSelect, tabTo } from "./keyboard";

// The preview build runs with VITE_MONITORING_METRICS_SOURCE=example, so the
// screen shows the labelled sample figures and sends no metrics request.
const notice =
  "Dados de exemplo · os números reais entram quando o servidor estiver pronto";

async function expectAccessible(page: Page) {
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(result.violations).toEqual([]);
}

async function expectNoHorizontalScroll(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    ),
  ).toBe(false);
}

test("a manager reads the metrics and changes the period with the keyboard", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/v1/monitoring-metrics")) {
      requests.push(request.url());
    }
  });
  await startSignedIn(page, "MANAGER");
  await page.goto("/metricas");

  await expect(
    page.getByRole("heading", { level: 1, name: "Métricas", exact: true }),
  ).toBeVisible();
  await expect(page.getByText(notice)).toBeVisible();
  // The polished page leads with the portal share of the last closed month.
  const share = page.getByRole("region", { name: "Participação do portal" });
  await expect(share.getByText("50%").first()).toBeVisible();
  await expect(
    share.getByText(/^O portal respondeu por 50% dos pedidos do ERP em /),
  ).toBeVisible();
  await expect(page.getByText(/não mostra que o contato causou/)).toBeVisible();
  const period = page.getByText(/^Período: /);
  await expect(period).toHaveText(/^Período: \w{3}\/\d{4} ·/);
  await expect(
    page.getByRole("button", { name: /exportar|baixar|pdf|planilha/i }),
  ).toHaveCount(0);

  // The custom period now sits in the closed "Personalizar" disclosure.
  await tabTo(page, page.locator("summary", { hasText: "Personalizar" }));
  await page.keyboard.press("Enter");
  const from = page.getByRole("combobox", { name: /^De/ });
  await tabTo(page, from);
  await stepSelect(page, from, "ArrowUp");
  await tabTo(page, page.getByRole("button", { name: "Aplicar" }));
  await page.keyboard.press("Enter");
  await expect(period).toHaveText(/^Período: \w{3}\/\d{4} a \w{3}\/\d{4} ·/);
  expect(requests).toEqual([]);
});

test("the menu offers Métricas only to the manager", async ({ page }) => {
  await startSignedIn(page, "SELLER");
  await page.goto("/clientes");
  await expect(page.getByRole("link", { name: "Métricas" })).toHaveCount(0);

  await page.goto("/metricas");
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Você não tem acesso a esta página",
    }),
  ).toBeVisible();
});

for (const width of [390, 1280] as const) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`the metrics screen is accessible at ${width} px in ${colorScheme}`, async ({
      page,
    }, testInfo) => {
      await startSignedIn(page, "MANAGER");
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      await page.goto("/metricas");
      await expect(page.getByText("50%").first()).toBeVisible();

      await expectAccessible(page);
      await expectNoHorizontalScroll(page);
      await page.screenshot({
        path: testInfo.outputPath(
          `monitoring-metrics-${width}-${colorScheme}.png`,
        ),
        fullPage: true,
      });
    });
  }
}
