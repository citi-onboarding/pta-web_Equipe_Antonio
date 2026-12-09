import { expect, test } from "@playwright/test";
import type { Page, TestInfo } from "@playwright/test";

import AxeBuilder from "./axe";
import { startSignedIn } from "./auth-session";
import { tabTo } from "./keyboard";

// The preview build reads every source from the labelled sample data, so the
// weekly matters, the counts and the summary use only invented records.

async function expectAccessible(page: Page) {
  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);
}

async function expectNoHorizontalScroll(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    ),
  ).toBe(false);
}

async function capture(page: Page, testInfo: TestInfo, name: string) {
  await page.screenshot({ path: testInfo.outputPath(name), fullPage: true });
}

async function openDashboard(page: Page, role: "MANAGER" | "FINANCE") {
  await startSignedIn(page, role);
  await page.clock.setFixedTime(Date.UTC(2026, 11, 7, 15));
  await page.goto("/painel");
  const card = page.getByRole("region", { name: "Pautas da semana" });
  await expect(
    card.getByRole("list", { name: "Pautas da semana" }),
  ).toBeVisible();
  return card;
}

test("a manager works through the weekly matters with the keyboard", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  const card = await openDashboard(page, "MANAGER");

  const progress = card.getByText(/^0 de \d+ tratados?$/);
  await expect(progress).toBeVisible();
  const total = Number(
    (await progress.textContent())?.split(" de ")[1]?.split(" ")[0],
  );
  expect(total).toBeGreaterThan(0);
  expect(total).toBeLessThanOrEqual(5);
  await expect(
    page.getByText(
      total === 1
        ? "1 assunto pede a sua atenção."
        : `${total} assuntos pedem a sua atenção.`,
    ),
  ).toBeVisible();

  await tabTo(page, card.getByRole("button", { name: "Ver tudo" }));
  await page.keyboard.press("Enter");
  const window = page.getByRole("dialog", { name: "Pautas da semana" });
  await expect(window).toBeVisible();
  const items = window
    .getByRole("list", { name: "Pautas da semana" })
    .getByRole("listitem");
  await expect(items).toHaveCount(total);

  const handled = items.first().getByRole("button", { name: /^Já tratei:/ });
  await tabTo(page, handled);
  await page.keyboard.press("Enter");
  await expect(handled).toHaveAttribute("aria-pressed", "true");
  await expect(window.getByText(`1 de ${total} tratado`)).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(handled).toHaveAttribute("aria-pressed", "false");

  const talk = window.getByRole("button", { name: /^Falar com / }).first();
  await tabTo(page, talk);
  await page.keyboard.press("Enter");
  const message = page.getByRole("dialog", { name: /^Mensagem para / });
  await expect(message).toBeVisible();
  const text = await message
    .getByRole("textbox", { name: "Revise o texto antes de enviar" })
    .inputValue();
  expect(text).not.toMatch(/R\$|\d/);
  const whatsApp = message.getByRole("link", {
    name: "Abrir no WhatsApp (abre numa nova aba)",
  });
  await expect(whatsApp).toHaveAttribute(
    "href",
    `https://wa.me/?text=${encodeURIComponent(text)}`,
  );
  await expect(whatsApp).toHaveAttribute("rel", "noopener noreferrer");
  await page.keyboard.press("Escape");
  await expect(message).toBeHidden();
  // Esc closes only the message: the matters stay open and the focus goes
  // back to the button that opened it.
  await expect(window).toBeVisible();
  await expect(talk).toBeFocused();

  // Every figure is sample data: no request for them leaves the browser.
  expect(
    requests.filter((url) =>
      /\/api\/v1\/(contracts|finance-queue|sales-dashboard)\b/.test(url),
    ),
  ).toEqual([]);
});

test("a manager copies the weekly summary", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openDashboard(page, "MANAGER");

  await tabTo(page, page.getByRole("button", { name: "Resumo da semana" }));
  await page.keyboard.press("Enter");
  const summary = page.getByRole("dialog", { name: "Resumo da semana" });
  const field = summary.getByRole("textbox", {
    name: "Revise antes de copiar",
  });
  await expect(field).toHaveValue(
    /^Semana de \d{2}\/\d{2} a \d{2}\/\d{2}: faturamento de R\$/,
  );
  await field.press("Control+End");
  await field.pressSequentially(" Fim.");
  await summary.getByRole("button", { name: "Copiar resumo" }).click();
  await expect(summary.getByRole("status")).toHaveText("Resumo copiado.");
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  // The system clipboard may turn line breaks into CR LF.
  expect(copied.replaceAll("\r\n", "\n")).toBe(await field.inputValue());
  expect(copied.endsWith(" Fim.")).toBe(true);
});

test("finance sees overdue customers and waiting orders", async ({ page }) => {
  const card = await openDashboard(page, "FINANCE");
  await card.getByRole("button", { name: "Ver tudo" }).click();
  const window = page.getByRole("dialog", { name: "Pautas da semana" });
  await expect(window.getByText("Em atraso").first()).toBeVisible();
  await expect(window.getByText("Na fila do financeiro").first()).toBeVisible();
  await expect(window.getByText(/Avisar até|Prazo de aviso/)).toHaveCount(0);
  // The menu shows no sample-data notice, so it counts no sample orders.
  await expect(
    page
      .getByRole("navigation", { name: "Menu principal" })
      .getByRole("link", { name: "Fila do financeiro", exact: true }),
  ).toBeVisible();
});

test("a seller's menu counts no sample customers", async ({ page }) => {
  await startSignedIn(page, "SELLER");
  await page.clock.setFixedTime(Date.UTC(2026, 11, 7, 15));
  await page.goto("/clientes");
  await expect(
    page
      .getByRole("navigation", { name: "Menu principal" })
      .getByRole("link", { name: "Clientes em atraso", exact: true }),
  ).toBeVisible();
});

for (const width of [390, 1280] as const) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`keeps the weekly matters accessible at ${width} px in ${colorScheme}`, async ({
      page,
    }, testInfo) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      const card = await openDashboard(page, "MANAGER");
      await expectNoHorizontalScroll(page);
      await expectAccessible(page);
      await capture(page, testInfo, `agenda-${width}-${colorScheme}.png`);

      await card.getByRole("button", { name: "Ver tudo" }).click();
      const window = page.getByRole("dialog", { name: "Pautas da semana" });
      await expect(window).toBeVisible();
      await window
        .getByRole("button", { name: /^Já tratei:/ })
        .first()
        .click();
      await expectNoHorizontalScroll(page);
      await expectAccessible(page);
      await capture(
        page,
        testInfo,
        `agenda-window-${width}-${colorScheme}.png`,
      );
      await page.keyboard.press("Escape");

      await page.getByRole("button", { name: "Resumo da semana" }).click();
      await expect(
        page.getByRole("dialog", { name: "Resumo da semana" }),
      ).toBeVisible();
      await expectNoHorizontalScroll(page);
      await expectAccessible(page);
      await capture(page, testInfo, `summary-${width}-${colorScheme}.png`);
    });
  }
}
