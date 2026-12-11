import { expect, test } from "@playwright/test";

import { authPassword, authUsers, installAuthApi } from "./auth-session";
import AxeBuilder from "./axe";
import { tabTo } from "./keyboard";

const sampleId = "3b7e1c52-9a04-4d6b-8f21-5c0e7a91d006";
const flaggedId = "3b7e1c52-9a04-4d6b-8f21-5c0e7a91d007";
// The dashboard's level-1 heading greets by the hour in Recife.
const dashboardGreeting = /^(Bom dia|Boa tarde|Boa noite)$/;

for (const width of [390, 1280] as const) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`manager confirms a sample contract by keyboard at ${width}px in ${colorScheme}`, async ({
      page,
    }, testInfo) => {
      await installAuthApi(page);
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      await page.goto("/entrar");
      await page.getByLabel("E-mail").fill(authUsers.MANAGER.email);
      await page.getByLabel("Senha", { exact: true }).fill(authPassword);
      await page.keyboard.press("Enter");
      await expect(
        page.getByRole("heading", { level: 1, name: dashboardGreeting }),
      ).toBeVisible();

      await page.goto(`/triagem/${sampleId}`);
      const propose = page.getByRole("button", { name: "Propor cadastro" });
      await expect(propose).toBeVisible();
      await tabTo(page, propose);
      await page.keyboard.press("Enter");
      await expect(
        page.getByRole("heading", { name: "Conferir contrato proposto" }),
      ).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
      const proposalAxe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect(proposalAxe.violations).toEqual([]);
      await page.screenshot({
        path: testInfo.outputPath(`proposal-form-${width}-${colorScheme}.png`),
        fullPage: true,
      });
      const money = page.getByLabel("Volume mínimo mensal (R$)");
      await tabTo(page, money);
      await page.keyboard.press("ControlOrMeta+A");
      await page.keyboard.type("35.000,00");
      await tabTo(
        page,
        page.getByRole("button", { name: "Confirmar e salvar" }),
      );
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/contratos$/);
      await expect(
        page.getByText(
          "Contratos inventados · a lista real ainda não está ligada.",
        ),
      ).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect(results.violations).toEqual([]);
      await page.screenshot({
        path: testInfo.outputPath(
          `contract-proposal-${width}-${colorScheme}.png`,
        ),
        fullPage: true,
      });
    });
  }
}

for (const width of [390, 1280] as const) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`manager sees the instruction warning at ${width}px in ${colorScheme}`, async ({
      page,
    }, testInfo) => {
      await installAuthApi(page);
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      await page.goto("/entrar");
      await page.getByLabel("E-mail").fill(authUsers.MANAGER.email);
      await page.getByLabel("Senha", { exact: true }).fill(authPassword);
      await page.keyboard.press("Enter");
      await expect(
        page.getByRole("heading", { level: 1, name: dashboardGreeting }),
      ).toBeVisible();

      await page.goto(`/triagem/${flaggedId}`);
      const propose = page.getByRole("button", { name: "Propor cadastro" });
      await expect(propose).toBeVisible();
      await tabTo(page, propose);
      await page.keyboard.press("Enter");
      await expect(
        page.getByRole("note").filter({
          hasText: "Este PDF tinha instruções para o sistema.",
        }),
      ).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect(results.violations).toEqual([]);
      await page.screenshot({
        path: testInfo.outputPath(
          `proposal-warning-${width}-${colorScheme}.png`,
        ),
        fullPage: true,
      });
    });
  }
}
