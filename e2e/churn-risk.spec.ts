import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { startSignedIn } from "./auth-session";

test("manager filters labelled example risks without a contact action", async ({
  page,
}) => {
  await startSignedIn(page, "MANAGER");
  await page.goto("/clientes-em-risco");
  await expect(
    page.getByRole("heading", { level: 1, name: "Clientes em risco" }),
  ).toBeVisible();
  await expect(page.getByText(/dados de exemplo/i)).toBeVisible();
  await expect(
    page.getByText("Nota provisória: dias sem comprar"),
  ).toBeVisible();
  await expect(page.getByText(/9 alto · 14 médio/)).toBeVisible();
  await expect(
    page.getByRole("columnheader", { name: "Vendedor" }),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Vendedor" })
    .selectOption("Juliana Freitas");
  await page.getByRole("combobox", { name: "Faixa" }).selectOption("high");
  await expect(
    page.getByRole("row", { name: /Comercial Surubim/ }),
  ).toBeVisible();
  await expect(page.getByRole("row", { name: /Elétrica Recife/ })).toHaveCount(
    0,
  );
  await expect(page.getByText(/2 alto · 1 médio/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Marcar contato feito" }),
  ).toHaveCount(0);
});

test("seller can mark a sample contact from the keyboard", async ({ page }) => {
  await startSignedIn(page, "SELLER");
  await page.goto("/clientes-em-risco");
  await expect(
    page.getByRole("row", { name: /Comercial Surubim/ }),
  ).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Vendedor" })).toHaveCount(0);
  await expect(
    page.getByRole("columnheader", { name: "Vendedor" }),
  ).toHaveCount(0);
  const button = page
    .getByRole("row", { name: /Comercial Surubim/ })
    .getByRole("button", { name: "Marcar contato feito" });
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(
    page
      .getByRole("row", { name: /Comercial Surubim/ })
      .getByText(/Contato em \d{2}\/\d{2}/),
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
