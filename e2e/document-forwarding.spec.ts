import { expect, test } from "@playwright/test";
import type { Page, TestInfo } from "@playwright/test";

import AxeBuilder from "./axe";
import { startSignedIn } from "./auth-session";
import { tabTo } from "./keyboard";

const otherId = "3b7e1c52-9a04-4d6b-8f21-5c0e7a91d003";
const otherName = "Comunicado de recesso - exemplo.pdf";
const receivedName = "Aviso de débito - exemplo.pdf";

async function expectAccessible(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(results.violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
}

async function capture(page: Page, testInfo: TestInfo, name: string) {
  await page.screenshot({ path: testInfo.outputPath(name), fullPage: true });
}

for (const width of [390, 1280] as const) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`a seller forwards an other document by keyboard at ${width} px in ${colorScheme}`, async ({
      page,
    }, testInfo) => {
      await startSignedIn(page, "SELLER");
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      await page.goto(`/triagem/${otherId}`);

      await expect(page.getByText("Sugestão da IA: Financeiro")).toBeVisible();
      await expect(page.getByText("Resumo", { exact: true })).toBeVisible();
      await expectAccessible(page);
      await capture(
        page,
        testInfo,
        `forward-panel-${width}-${colorScheme}.png`,
      );

      const group = page.getByRole("radiogroup", {
        name: "Encaminhar documento",
      });
      await tabTo(page, group.getByRole("radio", { name: "Financeiro" }));
      await page.keyboard.press("Space");
      const forward = page.getByRole("button", { name: "Encaminhar" });
      await tabTo(page, forward);
      await page.keyboard.press("Enter");
      await expect(
        page.getByText(/^Encaminhado para Financeiro em /),
      ).toBeVisible();
      await expect(forward).toHaveCount(0);

      // In-app navigation: a reload would drop the in-memory sample forwards.
      if (width === 390) {
        await page.getByRole("button", { name: "Abrir menu" }).press("Enter");
      }
      await page
        .getByRole(width === 390 ? "dialog" : "navigation", {
          name: width === 390 ? "Menu" : "Menu principal",
        })
        .getByRole("link", { name: "Documentos encaminhados" })
        .press("Enter");
      await expect(
        page.getByRole("heading", {
          level: 1,
          name: "Documentos encaminhados",
        }),
      ).toBeVisible();
      await expect(page.getByRole("tab", { name: "Recebidos" })).toHaveCount(0);
      await expect(page.getByText(otherName)).toBeVisible();
      await expectAccessible(page);
      await capture(
        page,
        testInfo,
        `forwards-sent-${width}-${colorScheme}.png`,
      );
    });

    test(`finance reads the received forwards at ${width} px in ${colorScheme}`, async ({
      page,
    }, testInfo) => {
      await startSignedIn(page, "FINANCE");
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      await page.goto("/documentos-encaminhados");

      await expect(page.getByText(receivedName)).toBeVisible();
      await expect(
        page.getByText("PDF indisponível: apagado depois de 90 dias."),
      ).toBeVisible();
      await expect(
        page.getByRole("tab", { name: "Enviados por mim" }),
      ).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: `Baixar PDF: ${receivedName}` }),
      ).toBeVisible();
      await expectAccessible(page);
      await capture(
        page,
        testInfo,
        `forwards-received-${width}-${colorScheme}.png`,
      );
    });
  }
}

test("an admin has no entry and is denied the address", async ({ page }) => {
  await startSignedIn(page, "ADMIN");
  await page.goto("/documentos-encaminhados");

  await expect(
    page.getByRole("heading", { name: "Você não tem acesso a esta página" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Documentos encaminhados" }),
  ).toHaveCount(0);
});
