import { expect, test } from "@playwright/test";
import type { Page, TestInfo } from "@playwright/test";

import AxeBuilder from "./axe";
import { startSignedIn } from "./auth-session";

const sampleLabel =
  "Avisos inventados · os avisos reais ainda não estão ligados.";

async function expectAccessible(page: Page) {
  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);
}

for (const scenario of [
  {
    role: "MANAGER" as const,
    path: "/contratos",
    count: "2 contratos pedem aviso",
    details: [
      /Contrato EX-2025-044 de Iluminação Exemplo Ltda: o prazo de aviso venceu em \d{2}\/\d{2}\/\d{4}\./,
      /Contrato EX-2025-052 de Comercial Fictícia ME: avisar até \d{2}\/\d{2}\/\d{4}\./,
    ],
  },
  {
    role: "SELLER" as const,
    path: "/clientes",
    count: "1 contrato pede aviso",
    details: [
      /Contrato EX-2025-060 de Obras Pitanga Ltda: avisar até \d{2}\/\d{2}\/\d{4}\./,
    ],
  },
]) {
  for (const width of [390, 1280] as const) {
    for (const colorScheme of ["light", "dark"] as const) {
      test(`${scenario.role} sample notice is accessible at ${width}px in ${colorScheme}`, async ({
        page,
      }, testInfo: TestInfo) => {
        await startSignedIn(page, scenario.role);
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme });
        await page.goto(scenario.path);

        const notices = page.getByRole("region", { name: scenario.count });
        await expect(notices).toBeVisible();
        await expect(notices.getByText(sampleLabel)).toBeVisible();
        await expect(notices.getByRole("link")).toHaveText(scenario.details);
        await expect(
          page.getByRole("heading", {
            level: 1,
            name: scenario.role === "MANAGER" ? "Contratos" : "Clientes",
          }),
        ).toBeVisible();
        if (scenario.role === "MANAGER") {
          const menu =
            width < 768
              ? await openDrawer(page)
              : page.getByRole("complementary");
          await expect(
            menu.getByRole("link", {
              name: "Contratos (2 contratos pedem aviso)",
              exact: true,
            }),
          ).toBeVisible();
        }

        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        );
        expect(overflow).toBe(false);
        await expectAccessible(page);
        await page.screenshot({
          path: testInfo.outputPath(
            `contract-notices-${scenario.role.toLowerCase()}-${width}-${colorScheme}.png`,
          ),
          fullPage: true,
        });
      });
    }
  }
}

test("seller opens the sample customer from its contract notice", async ({
  page,
}) => {
  await startSignedIn(page, "SELLER");
  await page.goto("/clientes");

  const notices = page.getByRole("region", { name: "1 contrato pede aviso" });
  await notices
    .getByRole("link", { name: /Contrato EX-2025-060 de Obras Pitanga Ltda/ })
    .click();

  await expect(page).toHaveURL(/\/clientes\/EX-C-9001$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Obras Pitanga Ltda" }),
  ).toBeVisible();
});

async function openDrawer(page: Page) {
  await page.getByRole("button", { name: "Abrir menu" }).click();
  return page.getByRole("dialog", { name: "Menu" });
}
