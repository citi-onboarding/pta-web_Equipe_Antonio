import { expect, test } from "@playwright/test";

import AxeBuilder from "./axe";
import {
  apiCorsHeaders,
  authPassword,
  authUsers,
  fulfillApi,
  installAuthApi,
  installErpStatusApi,
  openAccount,
  startSignedIn,
  tokenFor,
} from "./auth-session";
import { tabTo } from "./keyboard";

test.use({ timezoneId: "Asia/Tokyo" });

const staleDate = "Dados do ERP de 24/11 às 10h05 · desatualizados";
const cases = [
  { colorScheme: "light", background: "rgb(251, 239, 207)" },
  { colorScheme: "dark", background: "rgb(46, 36, 8)" },
] as const;

const normalStatuses = [
  {
    label: "ERP sincronizado hoje às 10:40",
    now: "2026-11-24T14:30:00Z",
    lastSucceededAt: "2026-11-24T13:40:00Z",
  },
  {
    label: "ERP sincronizado em 24/11 às 23:50",
    now: "2026-11-25T03:10:00Z",
    lastSucceededAt: "2026-11-25T02:50:00Z",
  },
  {
    label: "Nenhuma sincronização do ERP concluída",
    now: "2026-11-24T14:30:00Z",
    lastSucceededAt: null,
  },
];

test("requests ERP status with the confirmed Bearer after signing in", async ({
  page,
}, testInfo) => {
  await page.clock.setFixedTime(new Date("2026-11-24T14:30:00Z"));
  await installAuthApi(page);
  const authorization = await installErpStatusApi(page, "2026-11-24T13:40:00Z");
  const loginStarted = Promise.withResolvers<void>();
  const loginResponse = Promise.withResolvers<void>();
  await page.route("**/api/v1/auth/login", async (route) => {
    if (route.request().method() === "POST") {
      loginStarted.resolve();
      await loginResponse.promise;
    }
    await route.fallback();
  });

  await page.goto("/clientes");
  await expect(page).toHaveURL(/\/entrar$/);
  expect(authorization).toEqual([]);
  await page
    .getByRole("textbox", { name: "E-mail" })
    .fill(authUsers.SELLER.email);
  await page.getByLabel("Senha", { exact: true }).fill(authPassword);
  try {
    await page.getByRole("button", { name: "Entrar" }).click();
    await loginStarted.promise;
    await expect(page).toHaveURL(/\/entrar$/);
    expect(authorization).toEqual([]);
  } finally {
    loginResponse.resolve();
  }

  await expect(page).toHaveURL(/\/clientes$/);
  const header = page.getByRole("banner");
  await expect(
    page.getByRole("complementary").getByText(authUsers.SELLER.email),
  ).toBeVisible();
  await expect(header.getByRole("status")).toHaveText(
    "ERP sincronizado hoje às 10:40",
  );
  expect(authorization).toEqual([`Bearer ${tokenFor("SELLER")}`]);
  await testInfo.attach("after-authenticated-header", {
    body: await page.screenshot(),
    contentType: "image/png",
  });
});

for (const { label, now, lastSucceededAt } of normalStatuses) {
  test(`displays "${label}" without stale warning styling`, async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date(now));
    await startSignedIn(page);
    await installErpStatusApi(page, lastSucceededAt);
    await page.goto("/clientes");

    const status = page.getByRole("banner").getByRole("status");
    await expect(status).toHaveText(label);
    await expect(status).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  });
}

for (const { colorScheme, background } of cases) {
  test(`shows an accessible stale warning at mobile and desktop widths in ${colorScheme} mode`, async ({
    page,
  }, testInfo) => {
    await page.clock.setFixedTime(new Date("2026-11-24T14:30:00Z"));
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width: 390, height: 844 });
    await startSignedIn(page);
    const authorization = await installErpStatusApi(
      page,
      "2026-11-24T13:05:00Z",
    );
    await page.goto("/clientes");

    const header = page.getByRole("banner");
    const warning = header.getByRole("status").filter({ hasText: staleDate });
    await expect(warning).toBeVisible();
    await expect(warning).toHaveCSS("background-color", background);
    expect(authorization).toEqual([`Bearer ${tokenFor("SELLER")}`]);
    await expect(await openAccount(page)).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(390);

    const menu = header.getByRole("button", { name: "Abrir menu" });
    const drawer = page.getByRole("dialog", { name: "Menu" });
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await tabTo(page, menu);
    await page.keyboard.press("Enter");
    await expect(drawer).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await expect(menu).toBeFocused();

    const mobileAccessibility = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(mobileAccessibility.violations).toEqual([]);
    await testInfo.attach(`erp-sync-${colorScheme}-390px`, {
      body: await page.screenshot(),
      contentType: "image/png",
    });

    await page.setViewportSize({ width: 1280, height: 844 });
    await expect(warning).toBeVisible();
    await expect(await openAccount(page)).toBeVisible();
    await expect(menu).toBeHidden();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(1280);

    const desktopAccessibility = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(desktopAccessibility.violations).toEqual([]);
    await testInfo.attach(`erp-sync-${colorScheme}-1280px`, {
      body: await page.screenshot(),
      contentType: "image/png",
    });
  });
}

test("keeps the brand and the menu on the first header row at 390 px", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-11-24T14:30:00Z"));
  await page.setViewportSize({ width: 390, height: 844 });
  await startSignedIn(page);
  await installErpStatusApi(page, "2026-11-24T13:05:00Z");
  // A real-length address: the short fixture e-mail fits on one row anyway.
  const seller = { ...authUsers.SELLER, email: "vendedor.teste@distrilux.com" };
  await page.route("**/api/v1/auth/me", async (route) => {
    if (route.request().method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: apiCorsHeaders(route) });
      return;
    }
    await fulfillApi(route, 200, seller);
  });
  await page.goto("/clientes");

  const header = page.getByRole("banner");
  const badge = header.getByRole("status");
  await expect(badge).toHaveText(staleDate);
  await expect(header.getByText(seller.email)).toBeHidden();
  await expect(header.getByRole("button", { name: "Sair" })).toHaveCount(0);
  const [brand, menu, status] = await Promise.all(
    [
      header.getByRole("img", { name: "DistriLux" }),
      header.getByRole("button", { name: "Abrir menu" }),
      badge,
    ].map(async (locator) => {
      const box = await locator.boundingBox();
      if (box === null) throw new Error("Header element is not rendered");
      return box;
    }),
  );
  const middle = (box: typeof brand) => box.y + box.height / 2;
  expect(Math.abs(middle(menu) - middle(brand))).toBeLessThan(4);
  expect(status.y).toBeGreaterThanOrEqual(menu.y + menu.height);
  // The warning icon stays beside its text instead of taking a line alone.
  const icon = await badge.locator("svg").boundingBox();
  expect(icon).not.toBeNull();
  expect(Math.abs(middle(icon!) - middle(status))).toBeLessThan(4);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});

for (const width of [390, 1280] as const) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`an admin reads the latest runs at ${width} px in ${colorScheme}`, async ({
      page,
    }, testInfo) => {
      await startSignedIn(page, "ADMIN");
      const run = {
        id: 2,
        kind: "erp_sync",
        startedAt: "2026-12-05T13:40:00.000Z",
        endedAt: "2026-12-05T13:42:00.000Z",
        result: "completed",
        failureKind: null,
        failureHttpStatus: null,
        recordsSaved: {
          customers: 100,
          products: 15,
          receivables: 5,
          total: 120,
        },
        rateLimitWaits: 0,
        outageRetries: 0,
      };
      await page.route("**/api/v1/erp-sync/runs**", async (route) => {
        if (route.request().method() === "OPTIONS") {
          await route.fulfill({ status: 204, headers: apiCorsHeaders(route) });
          return;
        }
        await fulfillApi(route, 200, {
          items: [
            run,
            {
              ...run,
              id: 1,
              startedAt: "2026-12-05T10:00:00.000Z",
              result: "failed",
              failureKind: "unavailable",
              failureHttpStatus: 503,
              recordsSaved: { ...run.recordsSaved, total: 0 },
            },
          ],
          page: 1,
          pageSize: 10,
          total: 2,
        });
      });
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      await page.goto("/sincronizacao");

      const runs = page.getByRole("table", { name: "Últimas execuções" });
      await expect(runs.getByRole("row")).toHaveCount(3);
      await expect(runs.getByRole("row").nth(1)).toContainText(
        "05/12 às 10h40",
      );
      await expect(runs.getByRole("row").nth(2)).toContainText(
        "o ERP está fora do ar",
      );
      const { violations } = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect(violations).toEqual([]);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow).toBe(false);
      await page.screenshot({
        path: testInfo.outputPath(`sync-runs-${width}-${colorScheme}.png`),
        fullPage: true,
      });
    });
  }
}
