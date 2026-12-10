import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/**
 * Moves the focus with Tab, as a keyboard user would, until it reaches the
 * target. Failing here means the target is out of the tab order, or further
 * than `max` stops from where the focus was.
 */
export async function tabTo(
  page: Page,
  target: Locator,
  { max = 60, backwards = false }: { max?: number; backwards?: boolean } = {},
) {
  for (let stops = 0; stops < max; stops += 1) {
    if (await target.evaluate((element) => element === document.activeElement))
      return;
    await page.keyboard.press(backwards ? "Shift+Tab" : "Tab");
  }
  await expect(target).toBeFocused();
}
