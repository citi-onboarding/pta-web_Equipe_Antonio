import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

import AxeBuilder from "./axe";
import { startSignedIn } from "./auth-session";
import { tabTo } from "./keyboard";

// The preview build runs with VITE_USERS_SOURCE=example, so these tests see
// the labelled sample accounts and send no request for the list.
const notice = "Contas inventadas · a lista real ainda não está ligada.";

async function openUsersByKeyboard(page: Page, width: number) {
  if (width < 768) {
    const openMenu = page.getByRole("button", { name: "Abrir menu" });
    await tabTo(page, openMenu);
    await page.keyboard.press("Enter");
  }
  const link = page
    .getByRole("navigation", { name: "Menu principal" })
    .getByRole("link", { name: "Usuários" });
  await tabTo(page, link);
  await page.keyboard.press("Enter");
}

for (const width of [390, 1280] as const) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`an administrator reaches the accounts by keyboard at ${width} px in ${colorScheme}`, async ({
      page,
    }, testInfo) => {
      const requests: string[] = [];
      page.on("request", (request) => {
        if (request.url().includes("/api/v1/users"))
          requests.push(request.url());
      });
      await startSignedIn(page, "ADMIN");
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      await page.goto("/carga-do-historico");
      await expect(
        page.getByRole("heading", { level: 1, name: "Carga do histórico" }),
      ).toBeVisible();

      await openUsersByKeyboard(page, width);

      await expect(page).toHaveURL(/\/usuarios$/);
      await expect(
        page.getByRole("heading", { level: 1, name: "Usuários" }),
      ).toBeVisible();
      await expect(
        page.getByRole("table", { name: "Usuários do portal" }),
      ).toBeVisible();
      await expect(page.getByText(notice)).toBeVisible();

      const accessibility = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect(accessibility.violations).toEqual([]);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow).toBe(false);
      expect(requests).toEqual([]);
      await page.screenshot({
        path: testInfo.outputPath(`users-${width}-${colorScheme}.png`),
        fullPage: true,
      });
    });
  }
}
