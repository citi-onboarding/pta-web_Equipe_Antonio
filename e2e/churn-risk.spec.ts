import { expect, test } from "@playwright/test";

import AxeBuilder from "./axe";
import { startSignedIn } from "./auth-session";

test("manager uses Plan B2 filters, revenue card, manager contact with toast, and Ver ficha link", async ({
  page,
}) => {
  await startSignedIn(page, "MANAGER");
  await page.goto("/clientes-em-risco");

  await expect(
    page.getByRole("heading", { level: 1, name: "Clientes em risco" }),
  ).toBeVisible();
  await expect(
    page.getByText(/Ritmo de compra · calculado em \d{2}\/\d{2}/i),
  ).toBeVisible();
  await expect(page.getByText(/dados de exemplo/i)).toBeVisible();
  await expect(
    page.getByText("Nota provisória: dias sem comprar"),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Faturamento em jogo" }),
  ).toBeVisible();
  await expect(page.getByText(/9 alto · 14 médio/)).toBeVisible();
  await expect(page.getByText(/23 clientes · 0 com contato/)).toBeVisible();
  await expect(
    page.getByRole("columnheader", { name: "Vendedor" }),
  ).toBeVisible();

  await page
    .getByRole("combobox", { name: "Vendedor" })
    .selectOption("Marina Teixeira");
  await page.getByRole("button", { name: "Risco alto", exact: true }).click();

  const pitangaRow = page.getByRole("row", { name: /Obras Pitanga Ltda/ });
  await expect(pitangaRow).toBeVisible();
  await expect(
    page.getByRole("row", { name: /Elétrica Zimbro Ltda/ }),
  ).toHaveCount(0);
  await expect(page.getByText(/2 alto · 1 médio/)).toBeVisible();
  await expect(page.getByText(/3 clientes · 0 com contato/)).toBeVisible();

  await pitangaRow.getByRole("checkbox", { name: "Vendedor já falou" }).click();
  await expect(pitangaRow.getByText(/Contato em \d{2}\/\d{2}/)).toBeVisible();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Contato registrado: Obras Pitanga Ltda." }),
  ).toBeVisible();
  await expect(page.getByText(/3 clientes · 1 com contato/)).toBeVisible();

  await pitangaRow
    .getByRole("link", { name: /Ver ficha de Obras Pitanga Ltda/ })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Obras Pitanga Ltda" }),
  ).toBeVisible();
});

test("seller filters by band and marks a sample contact via keyboard Tab", async ({
  page,
}) => {
  await startSignedIn(page, "SELLER");
  await page.goto("/clientes-em-risco");

  const pitangaRow = page.getByRole("row", { name: /Obras Pitanga Ltda/ });
  await expect(pitangaRow).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Vendedor" })).toHaveCount(0);
  await expect(
    page.getByRole("columnheader", { name: "Vendedor" }),
  ).toHaveCount(0);

  await page.getByRole("button", { name: "Risco médio", exact: true }).click();
  await expect(
    page.getByRole("row", { name: /Elétrica Zimbro Ltda/ }),
  ).toBeVisible();
  await expect(pitangaRow).toHaveCount(0);

  await page
    .getByRole("button", { name: "Todas as faixas", exact: true })
    .click();
  await expect(pitangaRow).toBeVisible();

  // Reach the first row's contact button using Tab navigation (no .focus()).
  const targetButton = pitangaRow.getByRole("checkbox", { name: "Já falei" });
  let reached = false;
  for (let step = 0; step < 30; step += 1) {
    await page.keyboard.press("Tab");
    if (
      await targetButton.evaluate((node) => node === document.activeElement)
    ) {
      reached = true;
      break;
    }
  }
  expect(reached).toBe(true);

  await page.keyboard.press("Enter");
  await expect(pitangaRow.getByText(/Contato em \d{2}\/\d{2}/)).toBeVisible();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Contato registrado: Obras Pitanga Ltda." }),
  ).toBeVisible();
});

for (const width of [390, 1280] as const) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`risk list is accessible at ${width} px in ${colorScheme}`, async ({
      page,
    }, testInfo) => {
      await startSignedIn(page, "MANAGER");
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      await page.goto("/clientes-em-risco");
      await expect(
        page.getByRole("table", { name: "Clientes em risco" }),
      ).toBeVisible();
      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect(result.violations).toEqual([]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        ),
      ).toBe(false);
      await page.screenshot({
        path: testInfo.outputPath(`churn-risk-${width}-${colorScheme}.png`),
        fullPage: true,
      });
    });
  }
}
