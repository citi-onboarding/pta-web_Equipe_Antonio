import { readFileSync } from "node:fs";

import { expect, test } from "@playwright/test";
import type { Page, TestInfo } from "@playwright/test";

import AxeBuilder from "./axe";
import {
  authPassword,
  authUsers,
  installAuthApi,
  startSignedIn,
} from "./auth-session";

const previewApi = "http://localhost:3001";
const sampleId = "3b7e1c52-9a04-4d6b-8f21-5c0e7a91d001";
const sampleName = "Pedido de Compra 0412-2026 - Construtora Maracatu.pdf";

type VercelConfig = {
  headers: { source: string; headers: { key: string; value: string }[] }[];
};

/**
 * The policy Vercel sends. The preview build calls the API on localhost, which
 * only the production origin replaces: that is the single change made here.
 */
function publishedPolicy() {
  const config = JSON.parse(
    readFileSync("vercel.json", "utf8"),
  ) as VercelConfig;
  const policy = config.headers
    .flatMap((entry) => entry.headers)
    .find((header) => header.key === "Content-Security-Policy")?.value;
  if (!policy?.includes("connect-src 'self'")) {
    throw new Error("vercel.json has no connect-src policy.");
  }
  return policy.replace(
    "connect-src 'self'",
    `connect-src 'self' ${previewApi}`,
  );
}

/** Applies the policy to every document and records anything it blocks. */
async function enforcePublishedPolicy(page: Page) {
  const policy = publishedPolicy();
  const violations: string[] = [];
  const policed: string[] = [];

  await page.exposeFunction("reportViolation", (violation: string) => {
    violations.push(violation);
  });
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      void (
        window as unknown as { reportViolation: (value: string) => void }
      ).reportViolation(`${event.violatedDirective} ${event.blockedURI}`);
    });
  });
  page.on("console", (message) => {
    if (message.text().includes("Content Security Policy")) {
      violations.push(message.text());
    }
  });
  await page.route("http://127.0.0.1:4173/**", async (route) => {
    if (route.request().resourceType() !== "document") {
      await route.fallback();
      return;
    }
    const response = await route.fetch();
    policed.push(route.request().url());
    await route.fulfill({
      response,
      headers: { ...response.headers(), "content-security-policy": policy },
    });
  });

  return { violations, policed };
}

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

test("the sign-in page loads under the published policy", async ({ page }) => {
  await installAuthApi(page);
  const policy = await enforcePublishedPolicy(page);

  await page.goto("/entrar");
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();

  expect(policy.policed.length).toBeGreaterThan(0);
  await expect.poll(() => policy.violations, { timeout: 1_000 }).toEqual([]);
  // A violation is reported after the fact: look again once the page is idle.
  await page.waitForLoadState("networkidle");
  expect(policy.violations).toEqual([]);
});

for (const width of [390, 1280] as const) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`a seller reviews a sample PDF draft at ${width} px in ${colorScheme}`, async ({
      page,
    }, testInfo) => {
      await startSignedIn(page, "SELLER");
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      await page.goto(`/triagem/${sampleId}`);

      const create = page.getByRole("button", {
        name: "Criar rascunho do pedido",
      });
      await expect(create).toBeVisible();
      for (let step = 0; step < 30; step++) {
        await page.keyboard.press("Tab");
        if (await create.evaluate((el) => el === document.activeElement)) break;
      }
      await expect(create).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(
        /\/pedidos\/3b7e1c52-9a04-4d6b-8f21-5c0e7a91d101$/,
      );
      await expect(
        page.getByText(`Rascunho criado a partir de ${sampleName}`),
      ).toBeVisible();
      await expect(
        page
          .getByRole("region", { name: "Itens do pedido" })
          .getByRole("listitem"),
      ).toHaveCount(9);
      const review = page.getByRole("region", {
        name: "Linhas do PDF para revisar",
      });
      await expect(review.getByRole("listitem")).toHaveCount(3);
      await expect(review.getByText("Não encontrada")).toBeVisible();
      await expect(
        page.getByText("No PDF: R$ 41,00 · Vale o ERP: R$ 44,90"),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Enviar ao ERP" }),
      ).toBeVisible();
      await expectAccessible(page);
      await capture(page, testInfo, `pdf-draft-${width}-${colorScheme}.png`);
    });

    test(`a seller triages and downloads a PDF by keyboard at ${width} px in ${colorScheme}`, async ({
      page,
    }, testInfo) => {
      const requests: string[] = [];
      page.on("request", (request) => {
        if (request.url().includes("/api/v1/document-triage")) {
          requests.push(request.url());
        }
      });
      await installAuthApi(page);
      // Listening from the start: Playwright only intercepts the chooser once a
      // listener is registered, and registering right before the key can lose it.
      const chooser = page.waitForEvent("filechooser", { timeout: 0 });
      const policy = await enforcePublishedPolicy(page);
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });

      await page.goto("/entrar");
      await page.getByLabel("E-mail").fill(authUsers.SELLER.email);
      await page.getByLabel("Senha", { exact: true }).fill(authPassword);
      await page.keyboard.press("Enter");
      await expect(
        page.getByRole("heading", { level: 1, name: "Clientes" }),
      ).toBeVisible();
      // Below the desktop layout the menu is a drawer.
      if (width === 390) {
        await page.getByRole("button", { name: "Abrir menu" }).press("Enter");
      }
      await page
        .getByRole(width === 390 ? "dialog" : "navigation", {
          name: width === 390 ? "Menu" : "Menu principal",
        })
        .getByRole("link", { name: "Triagem" })
        .press("Enter");
      await expect(
        page.getByRole("heading", { level: 1, name: "Triagem" }),
      ).toBeVisible();
      await expect(
        page.getByRole("link", { name: /^Ver resultado/ }),
      ).toHaveCount(5);
      await expectAccessible(page);
      await capture(page, testInfo, `triage-${width}-${colorScheme}.png`);

      const input = page.getByLabel("Documento em PDF");
      await input.focus();
      // The field itself is invisible: the area around it shows the focus.
      await expect(page.locator(".upload-area")).toHaveCSS(
        "outline-style",
        "solid",
      );
      await page.keyboard.press("Enter");
      await (
        await chooser
      ).setFiles({
        name: "exemplo.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("%PDF-1.4\n%%EOF\n"),
      });
      await page.keyboard.press("Tab");
      await expect(page.getByRole("button", { name: "Enviar" })).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(page.getByText("Analisando o documento…")).toBeVisible();

      await expect(page).toHaveURL(new RegExp(`/triagem/${sampleId}$`));
      await expect(
        page.getByRole("heading", {
          level: 2,
          name: "Pedido · Construtora Maracatu (EX-C-9100)",
        }),
      ).toBeVisible();
      await expectAccessible(page);
      await capture(
        page,
        testInfo,
        `triage-result-${width}-${colorScheme}.png`,
      );

      await page
        .getByRole("link", { name: "Voltar para Triagem" })
        .press("Enter");
      // The result page has a button of the same name: wait until it is gone.
      // The name is exact because "Resultado da triagem" also contains it.
      await expect(page).toHaveURL(/\/triagem$/);
      await expect(
        page.getByRole("heading", { level: 1, name: "Triagem", exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", { level: 1, name: "Resultado da triagem" }),
      ).toHaveCount(0);
      const button = page.getByRole("button", {
        name: `Baixar PDF: ${sampleName}`,
      });
      await button.focus();
      await expect(button).toBeFocused();
      const download = page.waitForEvent("download");
      await page.keyboard.press("Enter");
      expect((await download).suggestedFilename()).toBe(sampleName);

      expect(policy.policed.length).toBeGreaterThan(0);
      expect(policy.violations).toEqual([]);
      expect(requests).toEqual([]);
    });
  }
}
