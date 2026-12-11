import { daysBetween } from "@/shared/lib/civil-date";

/** Length of the time axis, in days, ending today. */
export const RHYTHM_WINDOW_DAYS = 180;

export type PurchaseRhythm = {
  /** Days without ordering since the last purchase, null when unknown. */
  daysSince: number | null;
  /** Position of the last purchase on the axis, 0 (oldest) to 100 (today). */
  lastPurchasePct: number | null;
};

/** Places the last purchase on a 180-day axis that ends today. */
export function computePurchaseRhythm(
  lastPurchaseOn: string | null,
  today: string,
): PurchaseRhythm {
  if (!lastPurchaseOn) return { daysSince: null, lastPurchasePct: null };
  const daysSince = Math.max(0, daysBetween(lastPurchaseOn, today));
  const clamped = Math.min(daysSince, RHYTHM_WINDOW_DAYS);
  return {
    daysSince,
    lastPurchasePct:
      ((RHYTHM_WINDOW_DAYS - clamped) / RHYTHM_WINDOW_DAYS) * 100,
  };
}

/** Ticks of the fixed axis, in days before today. */
export const RHYTHM_TICK_DAYS = [150, 120, 90, 60, 30] as const;

/** Position of a date on the fixed axis, 0 (oldest) to 100 (today). */
export function rhythmPosition(date: string, today: string): number {
  const days = Math.min(
    Math.max(0, daysBetween(date, today)),
    RHYTHM_WINDOW_DAYS,
  );
  return ((RHYTHM_WINDOW_DAYS - days) / RHYTHM_WINDOW_DAYS) * 100;
}

/** The most recent distinct purchase days (issue days of titles) up to today, newest first. */
export function recentPurchaseDays(
  issueDays: readonly string[],
  today: string,
  count = 4,
): string[] {
  return [...new Set(issueDays)]
    .filter((day) => day <= today)
    .sort((a, b) => b.localeCompare(a))
    .slice(0, count);
}

/** Merges the known last purchase with the loaded purchase days into dot dates (newest first, max `count`). */
export function rhythmDots(
  lastPurchaseOn: string | null,
  loadedDays: readonly string[] | undefined,
  today: string,
  count = 4,
): string[] {
  const days = [
    ...(loadedDays ?? []),
    ...(lastPurchaseOn ? [lastPurchaseOn] : []),
  ];
  return recentPurchaseDays(days, today, count);
}
