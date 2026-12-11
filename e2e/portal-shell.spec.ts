import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

import AxeBuilder from "./axe";
import { openAccount, startSignedIn } from "./auth-session";

const lightPage = "rgb(255, 255, 255)";
const darkPage = "rgb(6, 8, 12)";

async function expectAccessible(page: Page) {
  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);
}

async function expectNoHorizontalScroll(page: Page) {
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true);
}

/** The color the browser paints around the page, among the tags that apply. */
function browserColor(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLMetaElement>("meta[name=theme-color]")]
      .filter(({ media }) => matchMedia(media).matches)
      .map(({ content }) => content),
  );
}

test.describe("collapsible menu", () => {
  for (const width of [768, 1280] as const) {
    for (const colorScheme of ["light", "dark"] as const) {
      test(`opens beside the content at ${width} px in ${colorScheme}`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 720 });
        await page.emulateMedia({ colorScheme });
        await startSignedIn(page, "SELLER", { menu: "collapsed" });
        await page.goto("/clientes");
        const control = page.getByRole("button", { name: /menu lateral$/ });
        const title = page.getByRole("heading", { level: 1 });
        await expect(control).toHaveAttribute("aria-expanded", "false");
        await expect(page.getByRole("navigation")).toHaveCount(0);
        await expectNoHorizontalScroll(page);
        const collapsed = {
          control: (await control.boundingBox())!,
          title: (await title.boundingBox())!,
        };
        // The collapsed control does not cover the content.
        expect(collapsed.title.x).toBeGreaterThan(
          collapsed.control.x + collapsed.control.width,
        );
        await expectAccessible(page);

        await control.click();
        await expect(control).toHaveAttribute("aria-expanded", "true");
        await expect(
          page.getByRole("link", { name: "Clientes", exact: true }),
        ).toBeVisible();
        await expectNoHorizontalScroll(page);
        const menu = (await page.getByRole("complementary").boundingBox())!;
        expect(menu.width).toBe(232);
        expect((await title.boundingBox())!.x).toBeGreaterThanOrEqual(
          menu.x + menu.width + 16,
        );
        await expectAccessible(page);

        await control.click();
        await expect(control).toBeFocused();
        await expect(page.getByRole("navigation")).toHaveCount(0);
        expect((await title.boundingBox())!.x).toBe(collapsed.title.x);
      });
    }
  }

  test("opens the unpinned menu for the keyboard and lets Escape skip it", async ({
    page,
  }) => {
    await startSignedIn(page, "SELLER", { menu: "collapsed" });
    await page.goto("/clientes");
    await expect(
      page.getByRole("searchbox", { name: "Buscar cliente" }),
    ).toBeVisible();

    await page.keyboard.press("Tab");
    const control = page.getByRole("button", { name: "Fixar menu lateral" });
    await expect(control).toBeFocused();
    await expect(control).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("link", { name: "Clientes", exact: true }),
    ).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(control).toBeFocused();
    await expect(control).toHaveAttribute("aria-expanded", "false");
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("link", {
        name: /Contrato EX-2025-060 de Obras Pitanga Ltda/,
      }),
    ).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("searchbox", { name: "Buscar cliente" }),
    ).toBeFocused();
  });

  test("slides over the content when the pointer comes near and back when it leaves", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await startSignedIn(page, "SELLER", { menu: "collapsed" });
    await page.goto("/clientes");
    const control = page.getByRole("button", { name: "Fixar menu lateral" });
    const title = page.getByRole("heading", { level: 1 });
    const before = (await title.boundingBox())!;
    const menu = (await page.getByRole("complementary").boundingBox())!;

    await page.mouse.move(menu.x + 8, menu.y + 300);
    await expect(control).toHaveAttribute("aria-expanded", "true");
    await expect(
      page.getByRole("link", { name: "Clientes", exact: true }),
    ).toBeVisible();
    expect((await title.boundingBox())!.x).toBe(before.x);

    await page.mouse.move(menu.x + 700, menu.y + 300);
    await expect(control).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByRole("navigation")).toHaveCount(0);
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
  });

  test("stays as it was left after a navigation and a reload", async ({
    page,
  }) => {
    await startSignedIn(page, "SELLER", { menu: "collapsed" });
    await page.goto("/clientes");
    const control = page.getByRole("button", { name: /menu lateral$/ });
    await control.click();
    await page.getByRole("link", { name: "Triagem", exact: true }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Triagem" }),
    ).toBeVisible();
    await expect(control).toHaveAttribute("aria-expanded", "true");

    await page.reload();
    await expect(control).toHaveAttribute("aria-expanded", "true");
    await control.click();
    await page.reload();
    await expect(control).toHaveAttribute("aria-expanded", "false");
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([
      "distrilux.menu",
    ]);
  });

  test("fits a short window and reaches Sair by scrolling inside the menu", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 420 });
    await startSignedIn(page, "MANAGER");
    await page.goto("/contratos");

    const signOut = await openAccount(page);
    await expect(signOut).toBeInViewport();
    await signOut.click();
    await expect(page).toHaveURL(/\/entrar$/);
  });
});

test("keeps the header in view and what has focus out from under it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 500 });
  await startSignedIn(page, "SELLER");
  await page.goto("/clientes");
  await page.getByRole("searchbox", { name: "Buscar cliente" }).fill("quila");
  const links = page
    .getByRole("main")
    .getByRole("link", { name: /^Ateliê Quila/ });
  await expect(links.first()).toBeVisible();
  await links.last().focus();
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

  const header = (await page.getByRole("banner").boundingBox())!;
  expect(header.y).toBe(0);
  for (let index = (await links.count()) - 1; index > 0; index -= 1) {
    await page.keyboard.press("Shift+Tab");
    const focused = (await links.nth(index - 1).boundingBox())!;
    await expect(links.nth(index - 1)).toBeFocused();
    expect(focused.y).toBeGreaterThanOrEqual(header.height);
  }
});

test("offers the theme and Sair in the drawer at 390 px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "light" });
  await startSignedIn(page, "SELLER");
  await page.goto("/clientes");
  const signOut = await openAccount(page);
  const drawer = page.getByRole("dialog", { name: "Menu" });

  await drawer.getByRole("button", { name: "Tema escuro" }).click();
  await expect(drawer).toBeVisible();
  await expect(drawer).toHaveCSS("background-color", darkPage);
  for (const control of await drawer.getByRole("button").all()) {
    expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(36);
  }
  await expectAccessible(page);

  await signOut.click();
  await expect(page).toHaveURL(/\/entrar$/);
});

test.describe("theme", () => {
  test("keeps dark chosen on a light system, also after a reload", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "light" });
    // Records the theme in force when the portal first draws something.
    await page.addInitScript(() => {
      new MutationObserver((_changes, observer) => {
        if (document.querySelector("#root")?.hasChildNodes()) {
          observer.disconnect();
          Object.assign(window, {
            firstTheme: document.documentElement.dataset.theme ?? "system",
          });
        }
      }).observe(document, { childList: true, subtree: true });
    });
    await startSignedIn(page, "SELLER");
    await page.goto("/clientes");
    const body = page.locator("body");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(body).toHaveCSS("background-color", lightPage);
    expect(await browserColor(page)).toEqual(["#ffffff"]);

    await page.getByRole("button", { name: "Tema escuro" }).click();
    await expect(body).toHaveCSS("background-color", darkPage);
    expect(await browserColor(page)).toEqual(["#06080c"]);
    await expectAccessible(page);

    await page.reload();
    await expect(
      page.getByRole("button", { name: "Tema escuro" }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(body).toHaveCSS("background-color", darkPage);
    expect(
      await page.evaluate(
        () => (window as unknown as { firstTheme: string }).firstTheme,
      ),
    ).toBe("dark");
  });

  test("goes back to following the system", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await startSignedIn(page, "SELLER");
    await page.goto("/clientes");
    const body = page.locator("body");
    await page.getByRole("button", { name: "Tema claro" }).click();
    await expect(body).toHaveCSS("background-color", lightPage);
    expect(await browserColor(page)).toEqual(["#ffffff"]);

    await page.getByRole("button", { name: "Tema do sistema" }).click();
    await expect(body).toHaveCSS("background-color", darkPage);
    await page.emulateMedia({ colorScheme: "light" });
    await expect(body).toHaveCSS("background-color", lightPage);
    expect(await browserColor(page)).toEqual(["#ffffff"]);
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([
      "distrilux.menu",
    ]);
  });

  test("works while the browser blocks local storage", async ({ page }) => {
    const errors: Error[] = [];
    page.on("pageerror", (error) => errors.push(error));
    await page.emulateMedia({ colorScheme: "light" });
    await startSignedIn(page, "SELLER", { menu: "collapsed" });
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        get() {
          throw new DOMException("Denied", "SecurityError");
        },
      });
    });
    await page.goto("/clientes");

    await page.getByRole("button", { name: /menu lateral$/ }).click();
    await page.getByRole("button", { name: "Tema escuro" }).click();
    await expect(page.locator("body")).toHaveCSS("background-color", darkPage);
    expect(errors).toEqual([]);
  });
});
