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

/**
 * Moves a focused select one option with an arrow key. A customizable select
 * (`appearance: base-select`) opens its list on the arrow instead of changing
 * at once: then the arrow moves inside the list and Enter chooses.
 */
export async function stepSelect(
  page: Page,
  select: Locator,
  key: "ArrowDown" | "ArrowUp",
) {
  await page.keyboard.press(key);
  const opened = await select.evaluate((element) => {
    try {
      return element.matches(":open");
    } catch {
      return false;
    }
  });
  if (!opened) return;
  await page.keyboard.press(key);
  await page.keyboard.press("Enter");
}
