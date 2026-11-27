import { expect, test } from "@playwright/test";

import { startSignedIn } from "./auth-session";

test("closes the mobile drawer when the viewport widens", async ({ page }) => {
  await startSignedIn(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Abrir menu" }).click();

  const drawer = page.getByRole("dialog", { name: "Menu" });
  await expect(drawer).toBeVisible();

  await page.setViewportSize({ width: 1280, height: 800 });

  await expect(page.locator("dialog")).toHaveJSProperty("open", false);
  await expect(drawer).toBeHidden();
  await page
    .getByRole("complementary")
    .getByRole("link", { name: "Triagem" })
    .click();
  await expect(page).toHaveURL(/\/triagem$/);
});

test("clicking the backdrop closes the drawer and returns focus", async ({
  page,
}) => {
  await startSignedIn(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const opener = page.getByRole("button", { name: "Abrir menu" });
  await opener.click();

  const drawer = page.getByRole("dialog", { name: "Menu" });
  await expect(drawer).toBeVisible();

  await page.mouse.click(370, 400);

  await expect(drawer).toBeHidden();
  await expect(opener).toBeFocused();
});

test("clicking empty space inside the drawer keeps it open", async ({
  page,
}) => {
  await startSignedIn(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Abrir menu" }).click();

  const drawer = page.getByRole("dialog", { name: "Menu" });
  await drawer.getByRole("heading", { name: "Menu" }).click();
  await page.mouse.click(10, 830);

  await expect(drawer).toBeVisible();
});
