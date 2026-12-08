import AxeBuilder from "@axe-core/playwright";
import {
  expect,
  test,
  type Locator,
  type Page,
  type TestInfo,
} from "@playwright/test";

import { startSignedIn } from "./auth-session";

async function tabTo(page: Page, target: Locator) {
  await expect(target).toBeVisible();
  for (let step = 0; step < 20; step += 1) {
    const focused = await target.evaluate(
      (element) => element === document.activeElement,
    );
    if (focused) return;
    await page.keyboard.press("Tab");
  }
  await expect(target).toBeFocused();
}

async function checkPage(page: Page, testInfo: TestInfo, file: string) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(result.violations).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath(file), fullPage: true });
}

for (const role of ["SELLER", "MANAGER"] as const) {
  for (const width of [390, 1280]) {
    for (const colorScheme of ["light", "dark"] as const) {
      test(`orders are keyboard accessible for ${role} at ${width} px in ${colorScheme}`, async ({
        page,
      }, testInfo) => {
        const heading = role === "SELLER" ? "Meus pedidos" : "Pedidos";
        await startSignedIn(page, role);
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme });
        await page.goto("/pedidos");

        await expect(
          page.getByRole("heading", { name: heading, exact: true }),
        ).toBeVisible();
        await expect(
          page.getByRole("table", { name: "Pedidos" }),
        ).toBeVisible();
        await expect(page.getByRole("note")).toContainText("Dados de exemplo");
        await checkPage(page, testInfo, "orders-list.png");

        const search = page.getByLabel("Buscar cliente", { exact: true });
        const suggestion = page.getByRole("button", {
          name: /Oficina Cambará.*EX-C-9005/,
        });
        await tabTo(page, search);
        await page.keyboard.type("Cambará");
        await expect(suggestion).toBeVisible();
        await page.keyboard.press("Tab");
        await expect(suggestion).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(
          page.getByText("Cliente: Oficina Cambará Ltda", { exact: true }),
        ).toBeVisible();

        const status = page.getByRole("combobox", {
          name: "Status",
          exact: true,
        });
        await expect(status).toBeFocused();
        await page.keyboard.press("Home");
        // Each step applies at once and the field follows the URL, so the
        // next key waits for the status just applied.
        for (const value of ["DRAFT", "SENDING", "SENT"]) {
          await page.keyboard.press("ArrowDown");
          await expect(status).toHaveValue(value);
          await expect(page).toHaveURL(new RegExp(`status=${value}`));
        }
        // The status applies when chosen, without an apply button.
        await expect(page).toHaveURL(/customer=EX-C-9005&status=SENT/);
        await expect(status).toBeFocused();
        await expect(
          page.getByRole("button", { name: "Aplicar filtros" }),
        ).toHaveCount(0);

        const seller = page.getByLabel("Vendedor", { exact: true });
        if (role === "MANAGER") {
          await page.keyboard.press("Tab");
          await expect(seller).toBeFocused();
          await page.keyboard.type("Marina Teixeira");
          await page.keyboard.press("Escape");
          // The seller applies after a pause.
          await expect(page).toHaveURL(/seller=Marina\+Teixeira/);
          await expect(seller).toBeFocused();
        } else {
          await expect(seller).toHaveCount(0);
        }

        const open = page.getByRole("link", {
          name: /Ver pedido de Oficina Cambará/,
        });
        await expect(open).toBeVisible();
        await tabTo(page, open);
        await page.keyboard.press("Enter");
        await expect(
          page.getByRole("heading", { name: "Pedido", exact: true }),
        ).toBeVisible();
        await expect(
          page.getByRole("heading", { name: "Histórico" }),
        ).toBeVisible();
        await expect(page.getByRole("note")).toContainText("Dados de exemplo");
        await checkPage(page, testInfo, "order-detail.png");

        const back = page.getByRole("link", {
          name: `Voltar para ${heading}`,
          exact: true,
        });
        await tabTo(page, back);
        await page.keyboard.press("Enter");
        await expect(page).toHaveURL(/customer=EX-C-9005.*status=SENT/);
        await expect(open).toBeVisible();
      });
    }
  }
}
