import { expect, test } from "@playwright/test";
import type { Page, TestInfo } from "@playwright/test";

import AxeBuilder from "./axe";
import { startSignedIn } from "./auth-session";

// The preview build runs with VITE_CONTRACTS_SOURCE=example (playwright.config.ts),
// so these tests see the labelled sample contracts and send no contracts request.
const notice = "Contratos inventados · a lista real ainda não está ligada.";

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

async function capture(page: Page, testInfo: TestInfo, name: string) {
  await page.screenshot({ path: testInfo.outputPath(name), fullPage: true });
}

function situationCells(page: Page) {
  return page.getByRole("row").locator("td:nth-child(5)");
}

test("a manager opens Contratos from the menu and reads the five situations", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/v1/contracts")) {
      requests.push(request.url());
    }
  });
  await startSignedIn(page, "MANAGER");
  await page.goto("/");

  await page
    .getByRole("navigation", { name: "Menu principal" })
    .getByRole("link", { name: "Contratos" })
    .click();

  await expect(page).toHaveURL(/\/contratos$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Contratos" }),
  ).toBeVisible();
  await expect(page.getByText(notice)).toBeVisible();
  await expect(
    page.getByText(/^Contratos · situação em \d{2}\/\d{2}\/\d{4}$/),
  ).toBeVisible();
  await expect(
    page
      .getByRole("list", { name: "Contratos por situação" })
      .getByRole("listitem"),
  ).toHaveText([
    /Prazo de aviso vencido\s*1$/,
    /Avisar em breve\s*1$/,
    /Em dia\s*1$/,
    /Vencido\s*1$/,
    /Renovado automaticamente\s*1$/,
  ]);
  await expect(page.getByRole("columnheader")).toHaveText([
    "Cliente",
    "Número",
    "Fim da vigência",
    "Data limite de aviso",
    "Situação",
  ]);
  await expect(situationCells(page)).toHaveText([
    /Renovado automaticamente$/,
    /Vencido$/,
    /Prazo de aviso vencido$/,
    /Avisar até \d{2}\/\d{2}\/\d{4}$/,
    /Em dia$/,
  ]);
  await expect(
    page
      .getByRole("row", { name: /Comercial Fictícia ME/ })
      .getByText("Aditivo"),
  ).toBeVisible();
  await expect(page.getByText("Aditivo")).toHaveCount(1);
  expect(requests).toEqual([]);
});

test("a seller who types the contracts address sees the no-access page", async ({
  page,
}) => {
  await startSignedIn(page, "SELLER");
  await page.goto("/contratos");

  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Você não tem acesso a esta página",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 1, name: "Contratos" }),
  ).toHaveCount(0);
  await expect(page.getByRole("table")).toHaveCount(0);
});

for (const width of [390, 1280] as const) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`keeps the contracts list accessible at ${width} px in ${colorScheme}`, async ({
      page,
    }, testInfo) => {
      await startSignedIn(page, "MANAGER");
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      await page.goto("/contratos");
      await expect(situationCells(page)).toHaveCount(5);
      await expect(situationCells(page).first()).toContainText(
        "Renovado automaticamente",
      );

      await expectAccessible(page);
      await expectNoHorizontalScroll(page);
      await capture(page, testInfo, `contracts-${width}-${colorScheme}.png`);
    });
  }
}
