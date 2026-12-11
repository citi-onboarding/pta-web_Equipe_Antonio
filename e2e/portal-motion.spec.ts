import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

import { startSignedIn } from "./auth-session";

/** The start times of the screen entries running on the main area. */
function entryStarts(main: Locator) {
  return main.evaluate((element) =>
    element
      .getAnimations()
      .filter(
        (animation) =>
          animation instanceof CSSAnimation &&
          animation.animationName === "portal-enter",
      )
      .map((animation) => animation.startTime),
  );
}

/** The properties changed by the screen entry of the main area. */
function entryProperties(main: Locator) {
  return main.evaluate((element) => {
    const entry = element
      .getAnimations()
      .find(
        (animation) =>
          animation instanceof CSSAnimation &&
          animation.animationName === "portal-enter",
      );
    const timing = ["offset", "computedOffset", "easing", "composite"];
    return [
      ...new Set(
        (entry?.effect as KeyframeEffect | undefined)
          ?.getKeyframes()
          .flatMap((frame) => Object.keys(frame))
          .filter((key) => !timing.includes(key)),
      ),
    ];
  });
}

/** The CSS animation of an element, as its name and duration. */
function animationOf(locator: Locator) {
  return locator.evaluate((element) => {
    const { animationName, animationDuration } = getComputedStyle(element);
    return { name: animationName, duration: animationDuration };
  });
}

async function openPath(page: Page, name: string, heading = name) {
  await page.getByRole("link", { name, exact: true }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: heading }),
  ).toBeVisible();
}

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  const moves = reducedMotion === "no-preference";

  test.describe(`motion with ${reducedMotion}`, () => {
    test("restarts the screen entry on every route change", async ({
      page,
    }) => {
      await startSignedIn(page, "SELLER");
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.emulateMedia({ reducedMotion });
      await page.goto("/clientes");
      const main = page.getByRole("main");
      await expect(
        page.getByRole("heading", { level: 1, name: "Clientes" }),
      ).toBeVisible();
      // A long entry stays running between two route changes, so a missing
      // restart shows as the same start time.
      await page.addStyleTag({ content: ":root { --dur-enter: 5s; }" });

      await openPath(page, "Meus pedidos");
      if (!moves) {
        expect(await entryStarts(main)).toEqual([]);
      } else {
        await expect
          .poll(() => entryStarts(main))
          .toEqual([expect.any(Number)]);
        expect(await entryProperties(main)).toEqual(["opacity"]);
      }
      const [first] = await entryStarts(main);

      await openPath(page, "Clientes");
      if (!moves) {
        expect(await entryStarts(main)).toEqual([]);
      } else {
        await expect
          .poll(() => entryStarts(main))
          .toEqual([expect.any(Number)]);
        const [second] = await entryStarts(main);
        expect(second).toBeGreaterThan(first as number);
      }
    });

    test("fades the screen and the menus in", async ({ page }) => {
      await startSignedIn(page, "SELLER", { menu: "collapsed" });
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.emulateMedia({ reducedMotion });
      await page.goto("/clientes");
      const main = page.getByRole("main");
      await expect(
        page.getByRole("heading", { level: 1, name: "Clientes" }),
      ).toBeVisible();
      expect(await animationOf(main)).toEqual(
        moves
          ? { name: "portal-enter", duration: "0.18s" }
          : { name: "none", duration: "0s" },
      );

      const toggle = page.getByRole("button", { name: /menu lateral$/ });
      await toggle.click();
      const panel = page.locator(
        `#${await toggle.getAttribute("aria-controls")}`,
      );
      await expect(panel).toBeVisible();
      expect(await animationOf(panel)).toEqual(
        moves
          ? { name: "portal-enter", duration: "0.2s" }
          : { name: "none", duration: "0s" },
      );

      await page.setViewportSize({ width: 390, height: 844 });
      await page.getByRole("button", { name: "Abrir menu" }).click();
      const drawer = page.getByRole("dialog", { name: "Menu" });
      await expect(drawer).toBeVisible();
      expect(await animationOf(drawer)).toEqual(
        moves
          ? { name: "portal-enter", duration: "0.2s" }
          : { name: "none", duration: "0s" },
      );
    });

    test("brings the row glow in under the pointer", async ({ page }) => {
      await startSignedIn(page, "SELLER");
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.emulateMedia({ reducedMotion });
      await page.goto("/pedidos");
      const row = page.getByRole("main").locator(".ui-row").first();
      await expect(row).toBeVisible();
      const transition = await row.evaluate((element) => {
        const { transitionProperty, transitionDuration } =
          getComputedStyle(element);
        return { property: transitionProperty, duration: transitionDuration };
      });
      expect(transition).toEqual(
        moves
          ? { property: "--row-glow", duration: "0.2s" }
          : { property: "all", duration: "0s" },
      );

      await row.hover();
      await expect
        .poll(() =>
          row.evaluate((element) =>
            getComputedStyle(element).getPropertyValue("--row-glow"),
          ),
        )
        .toBe("12%");
    });

    for (const { role, path, bar } of [
      { role: "SELLER", path: "/clientes/EX-C-9001", bar: ".credit-bar" },
      { role: "FINANCE", path: "/fila-do-financeiro", bar: ".queue-bar" },
    ] as const) {
      test(`grows the bars of ${path} once`, async ({ page }) => {
        await startSignedIn(page, role);
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.emulateMedia({ reducedMotion });
        await page.goto(path);
        const first = page.locator(bar).first();
        await expect(first).toBeAttached();
        const animation = await first.evaluate((element) => {
          const style = getComputedStyle(element);
          return {
            name: style.animationName,
            count: style.animationIterationCount,
            // Growing from the start edge, not from the middle.
            fromStart: style.transformOrigin.startsWith("0px "),
          };
        });
        expect(animation).toEqual(
          moves
            ? { name: "bar-grow", count: "1", fromStart: true }
            : { name: "none", count: "1", fromStart: false },
        );
      });
    }
  });
}
