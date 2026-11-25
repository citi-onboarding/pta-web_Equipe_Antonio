import { expect, test } from "@playwright/test";

test("closes the mobile drawer when the viewport widens", async ({ page }) => {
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
