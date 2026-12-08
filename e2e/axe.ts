import BaseAxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";

/**
 * Waits for the animations and transitions that end, such as the fade of a
 * screen, a list or a menu. The endless ones, the loading mark and the
 * sign-in scene, never finish and are left running.
 */
export async function settleFiniteAnimations(page: Page) {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter(
          (animation) =>
            animation.playState !== "paused" &&
            animation.effect?.getTiming().iterations !== Infinity,
        )
        // A canceled animation rejects; it no longer paints anything.
        .map((animation) => animation.finished.catch(() => undefined)),
    ),
  );
}

/**
 * The axe builder of the browser tests. A fade still under way would lower
 * the contrast that axe measures, so it checks the page once it has settled.
 */
export default class AxeBuilder extends BaseAxeBuilder {
  private readonly settledPage: Page;

  constructor(options: ConstructorParameters<typeof BaseAxeBuilder>[0]) {
    super(options);
    this.settledPage = options.page;
  }

  override async analyze() {
    await settleFiniteAnimations(this.settledPage);
    return super.analyze();
  }
}
