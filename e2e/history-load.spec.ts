import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

import AxeBuilder from "./axe";
import { startSignedIn } from "./auth-session";
import { tabTo } from "./keyboard";

// The preview build runs with VITE_HISTORY_LOAD_SOURCE=example, so these tests
// see the labelled sample report and send no history load request.
const notice = "Números inventados · o relatório real ainda não está ligado.";
const ordersFile = "exemplo-pedidos.xlsx";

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

function recordHistoryRequests(page: Page) {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/v1/history-load/"))
      requests.push(request.url());
  });
  return requests;
}

test("an administrator reads the sample report and filters the lines with the keyboard", async ({
  page,
}) => {
  const requests = recordHistoryRequests(page);
  await startSignedIn(page, "ADMIN");
  await page.goto("/");

  await page
    .getByRole("navigation", { name: "Menu principal" })
    .getByRole("link", { name: "Carga do histórico" })
    .click();

  await expect(page).toHaveURL(/\/carga-do-historico$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Carga do histórico" }),
  ).toBeVisible();
  await expect(page.getByText(notice)).toBeVisible();
  await expect(page.getByRole("region", { name: ordersFile })).toContainText(
    "Lidas",
  );
  await expect(page.getByText("Página 1 de 2")).toBeVisible();

  const type = page.getByRole("combobox", { name: "Tipo de problema" });
  await tabTo(page, type);
  await type.selectOption({ label: "Cliente sem correspondência" });
  const rows = page
    .getByRole("table", { name: "Linhas da carga" })
    .getByRole("row");
  await expect(rows.nth(1)).toContainText("Cliente sem correspondência");
  await expect(rows.nth(1)).toContainText("Pendente");
  await expect(page.getByText("Página 1 de 1")).toBeVisible();

  await page
    .getByRole("combobox", { name: "Arquivo" })
    .selectOption("exemplo-titulos.csv");
  await expect(
    page.getByText("Nenhuma linha com esses filtros."),
  ).toBeVisible();
  expect(requests).toEqual([]);
});

test("a seller who types the address sees the no-access page", async ({
  page,
}) => {
  const requests = recordHistoryRequests(page);
  await startSignedIn(page, "SELLER");
  await page.goto("/carga-do-historico");

  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Você não tem acesso a esta página",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 1, name: "Carga do histórico" }),
  ).toHaveCount(0);
  expect(requests).toEqual([]);
});

for (const width of [390, 1280] as const) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`keeps the history load report accessible at ${width} px in ${colorScheme}`, async ({
      page,
    }, testInfo) => {
      await startSignedIn(page, "ADMIN");
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      await page.goto("/carga-do-historico");
      await expect(
        page.getByRole("table", { name: "Linhas da carga" }),
      ).toBeVisible();

      await expectAccessible(page);
      await expectNoHorizontalScroll(page);
      await page.screenshot({
        path: testInfo.outputPath(`history-load-${width}-${colorScheme}.png`),
        fullPage: true,
      });
    });
  }
}
