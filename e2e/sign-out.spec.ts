import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

import {
  authUsers,
  fulfillApi,
  recordLogout,
  sessionStorageKey,
  startSignedIn,
  tokenFor,
} from "./auth-session";
import type { AuthRole } from "./auth-session";

const landingByRole = {
  SELLER: "/clientes",
  MANAGER: "/painel",
  FINANCE: "/painel",
  ADMIN: "/usuarios",
} as const;
const titleByRole = {
  SELLER: "Clientes",
  MANAGER: "Painel",
  FINANCE: "Painel",
  ADMIN: "Usuários",
} as const;

function storedToken(page: Page) {
  return page.evaluate((key) => sessionStorage.getItem(key), sessionStorageKey);
}

async function expectAccessible(page: Page) {
  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);
}

// No page.goto or page.reload after Sair: startSignedIn seeds the token again
// in every new document, which would sign the user back in.
for (const logoutStatus of [204, 503]) {
  test(`signs a seller out and keeps internal pages closed when the API answers ${logoutStatus}`, async ({
    page,
  }) => {
    await startSignedIn(page, "SELLER");
    const logouts = await recordLogout(page, logoutStatus);
    await page.goto("/clientes");
    await expect(
      page.getByRole("heading", { level: 1, name: "Clientes" }),
    ).toBeVisible();
    await page
      .getByRole("navigation", { name: "Menu principal" })
      .getByRole("link", { name: "Meus pedidos" })
      .click();
    await expect(page).toHaveURL(/\/pedidos$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Meus pedidos" }),
    ).toBeVisible();
    expect(await storedToken(page)).toBe(tokenFor("SELLER"));

    await page.getByRole("button", { name: "Sair" }).click();

    await expect(page).toHaveURL(/\/entrar$/);
    await expect(
      page.getByRole("heading", { name: "Entrar no portal" }),
    ).toBeVisible();
    expect(logouts).toEqual([`Bearer ${tokenFor("SELLER")}`]);
    expect(await storedToken(page)).toBeNull();
    await expect(page.getByText(authUsers.SELLER.email)).toHaveCount(0);

    await page.goBack();

    await expect(page).toHaveURL(/\/entrar$/);
    await expect(
      page.getByRole("heading", { name: "Entrar no portal" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 1, name: "Clientes" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("heading", { level: 1, name: "Meus pedidos" }),
    ).toHaveCount(0);
    expect(await storedToken(page)).toBeNull();
  });
}

test("signs out while the browser is offline", async ({ context, page }) => {
  await startSignedIn(page, "SELLER");
  await page.goto("/clientes");
  await expect(
    page.getByRole("heading", { level: 1, name: "Clientes" }),
  ).toBeVisible();
  expect(await storedToken(page)).toBe(tokenFor("SELLER"));
  await context.setOffline(true);

  await page.getByRole("button", { name: "Sair" }).click();

  await expect(page).toHaveURL(/\/entrar$/);
  await expect(
    page.getByRole("heading", { name: "Entrar no portal" }),
  ).toBeVisible();
  expect(await storedToken(page)).toBeNull();
  await expect(page.getByText(authUsers.SELLER.email)).toHaveCount(0);
});

test("signs out from the unavailable session screen while the API is down", async ({
  page,
}) => {
  await startSignedIn(page, "MANAGER");
  await page.route("**/api/v1/auth/me", (route) =>
    fulfillApi(route, 503, { title: "Service Unavailable" }),
  );
  const logouts = await recordLogout(page, 503);
  await page.goto("/painel");
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Não foi possível conectar ao portal agora.",
    }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Sair" }).click();

  await expect(page).toHaveURL(/\/entrar$/);
  await expect(
    page.getByRole("heading", { name: "Entrar no portal" }),
  ).toBeVisible();
  expect(logouts).toEqual([`Bearer ${tokenFor("MANAGER")}`]);
  expect(await storedToken(page)).toBeNull();
});

for (const role of Object.keys(authUsers) as AuthRole[]) {
  test(`lets ${role} sign out`, async ({ page }) => {
    await startSignedIn(page, role);
    await page.goto(landingByRole[role]);
    await expect(
      page.getByRole("heading", { level: 1, name: titleByRole[role] }),
    ).toBeVisible();
    const signOut = page.getByRole("button", { name: "Sair" });
    await expect(signOut).toBeVisible();
    await expect(signOut).toBeEnabled();

    await signOut.click();

    await expect(page).toHaveURL(/\/entrar$/);
    await expect(
      page.getByRole("heading", { name: "Entrar no portal" }),
    ).toBeVisible();
    expect(await storedToken(page)).toBeNull();
  });
}

for (const width of [390, 1280]) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`shows an available Sair control at ${width} px in ${colorScheme}`, async ({
      page,
    }, testInfo) => {
      await startSignedIn(page, "SELLER");
      await page.setViewportSize({ width, height: 844 });
      await page.emulateMedia({ colorScheme });
      await page.goto("/clientes");

      await expect(
        page.getByRole("heading", { level: 1, name: "Clientes" }),
      ).toBeVisible();
      await expect(page.getByRole("button", { name: "Sair" })).toBeEnabled();
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth >
            document.documentElement.clientWidth,
        ),
      ).toBe(false);
      await expectAccessible(page);
      await page.screenshot({
        path: testInfo.outputPath(`sign-out-${width}-${colorScheme}.png`),
      });
    });
  }
}

test("Sair in one tab ends the other tabs of the same user and keeps another user's tab", async ({
  context,
  page,
}) => {
  // Same role, same token: the second manager tab is a duplicated tab.
  await startSignedIn(page, "MANAGER");
  const logouts = await recordLogout(page, 204);
  const duplicate = await context.newPage();
  await startSignedIn(duplicate, "MANAGER");
  const duplicateLogouts = await recordLogout(duplicate, 401);
  const sellerTab = await context.newPage();
  await startSignedIn(sellerTab, "SELLER");
  const sellerLogouts = await recordLogout(sellerTab, 204);
  for (const [tab, path, title] of [
    [page, "/painel", "Painel"],
    [duplicate, "/painel", "Painel"],
    [sellerTab, "/clientes", "Clientes"],
  ] as const) {
    await tab.goto(path);
    await expect(
      tab.getByRole("heading", { level: 1, name: title }),
    ).toBeVisible();
  }

  await page.getByRole("button", { name: "Sair" }).click();

  await expect(page).toHaveURL(/\/entrar$/);
  await expect(duplicate).toHaveURL(/\/entrar$/);
  await expect(
    duplicate.getByRole("heading", { name: "Entrar no portal" }),
  ).toBeVisible();
  await expect(duplicate.getByText(authUsers.MANAGER.email)).toHaveCount(0);
  expect(await storedToken(duplicate)).toBeNull();
  expect(logouts).toEqual([`Bearer ${tokenFor("MANAGER")}`]);
  expect(duplicateLogouts).toEqual([`Bearer ${tokenFor("MANAGER")}`]);

  await expect(
    sellerTab.getByRole("heading", { level: 1, name: "Clientes" }),
  ).toBeVisible();
  await expect(sellerTab).toHaveURL(/\/clientes$/);
  expect(await storedToken(sellerTab)).toBe(tokenFor("SELLER"));
  expect(sellerLogouts).toEqual([]);
});
