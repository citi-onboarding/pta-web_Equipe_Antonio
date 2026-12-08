import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

import AxeBuilder from "./axe";
import { startSignedIn } from "./auth-session";

// The preview build runs with VITE_SALES_DASHBOARD_SOURCE=example
// (playwright.config.ts), so the page reads the sample data, which covers the
// last closed week and the thirteen weeks before it. One window back reaches
// the first sample week, and the weeks before it have no data.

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

/** Presses Tab from where the focus is until the target has it. */
async function tabTo(page: Page, target: Locator, maxPresses = 40) {
  for (let press = 0; press < maxPresses; press += 1) {
    const focused = await target.evaluate(
      (element) => element === document.activeElement,
    );
    if (focused) {
      return;
    }
    await page.keyboard.press("Tab");
  }
  await expect(target).toBeFocused();
}

for (const width of [390, 1280] as const) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`a manager goes back by keyboard to the first sample week at ${width} px in ${colorScheme}`, async ({
      page,
    }, testInfo) => {
      const requests: string[] = [];
      page.on("request", (request) => {
        if (request.url().includes("/api/v1/sales-dashboard/")) {
          requests.push(request.url());
        }
      });
      await startSignedIn(page, "MANAGER");
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      await page.goto("/painel");
      const chart = page.getByRole("region", {
        name: "Faturamento semana a semana",
      });
      const bars = chart
        .getByRole("group", { name: "Semanas do gráfico" })
        .getByRole("button");
      await expect(bars).toHaveCount(13);
      const newest = await bars.last().getAttribute("aria-label");

      const older = chart.getByRole("button", { name: "Semanas anteriores" });
      const newer = chart.getByRole("button", { name: "Semanas seguintes" });
      await expect(newer).toHaveAttribute("aria-disabled", "true");
      await tabTo(page, older);
      await page.keyboard.press("Enter");

      // Only the first sample week has data: one bar, no band, no way back.
      await expect(bars).toHaveCount(1);
      await expect(bars.first()).toHaveAttribute("aria-pressed", "true");
      await expect(chart.getByText(/^Faixa normal/)).toHaveCount(0);
      await expect(chart.getByText("sem dados").first()).toBeVisible();
      await expect(chart.getByRole("alert")).toHaveCount(0);
      await expect(older).toHaveAttribute("aria-disabled", "true");
      await expect(older).toBeFocused();
      await expect(
        page.getByRole("region", { name: /^Faturamento · semana de / }),
      ).toContainText("R$");

      // Semanas anteriores stays in the tab order while unavailable; the next
      // Tab leads to Semanas seguintes.
      await page.keyboard.press("Tab");
      await expect(newer).toBeFocused();
      await expectAccessible(page);
      await expectNoHorizontalScroll(page);
      await page.screenshot({
        path: testInfo.outputPath(
          `dashboard-first-week-${width}-${colorScheme}.png`,
        ),
        fullPage: true,
      });

      await page.keyboard.press("Enter");
      await expect(bars).toHaveCount(13);
      await expect(bars.last()).toHaveAttribute("aria-label", newest ?? "");
      await expect(newer).toHaveAttribute("aria-disabled", "true");
      expect(requests).toEqual([]);
    });
  }
}
