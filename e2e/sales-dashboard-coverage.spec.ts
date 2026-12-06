import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

import { startSignedIn } from "./auth-session";

// The preview build runs with VITE_SALES_DASHBOARD_SOURCE=example
// (playwright.config.ts), so the page reads the sample data, which covers the
// last closed week and the three weeks before it. The fourth step back
// reaches a week without data.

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

const weekLabel = /^\d{2}\/\d{2}\/\d{4} a \d{2}\/\d{2}\/\d{4}$/;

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
    test(`a manager goes back by keyboard to the week without data at ${width} px in ${colorScheme}`, async ({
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
      const panel = page.getByRole("tabpanel", { name: "Semana" });
      await expect(
        panel.getByRole("region", { name: "Por vendedor" }),
      ).toBeVisible();

      const previous = page.getByRole("button", { name: "Semana anterior" });
      const label = panel.getByText(weekLabel);
      await tabTo(page, previous);
      for (let step = 1; step <= 4; step += 1) {
        const before = await label.textContent();
        await page.keyboard.press("Enter");
        await expect(label).not.toHaveText(before ?? "");
        if (step < 4) {
          await expect(
            panel.getByRole("region", { name: "Por vendedor" }),
          ).toBeVisible();
        }
      }

      await expect(panel.getByRole("status")).toHaveText(
        "Sem dados para esta semana",
      );
      await expect(label).toBeVisible();
      await expect(panel.getByRole("alert")).toHaveCount(0);
      await expect(
        panel.getByRole("button", { name: "Tentar novamente" }),
      ).toHaveCount(0);
      await expect(
        panel.getByRole("region", { name: "Por vendedor" }),
      ).toHaveCount(0);
      await expect(previous).toBeDisabled();

      // Semana anterior was disabled with the focus on it; the next Tab
      // must still lead to Próxima semana, not back to the top of the page.
      const next = page.getByRole("button", { name: "Próxima semana" });
      await page.keyboard.press("Tab");
      await expect(next).toBeFocused();
      await expectAccessible(page);
      await expectNoHorizontalScroll(page);
      await page.screenshot({
        path: testInfo.outputPath(
          `dashboard-no-data-${width}-${colorScheme}.png`,
        ),
        fullPage: true,
      });

      await page.keyboard.press("Enter");
      await expect(
        panel.getByRole("region", { name: "Por vendedor" }),
      ).toBeVisible();
      await expect(previous).toBeEnabled();
      expect(requests).toEqual([]);
    });
  }
}
