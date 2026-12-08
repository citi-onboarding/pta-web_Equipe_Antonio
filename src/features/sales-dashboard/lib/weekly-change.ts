import { MINUS_SIGN } from "@/shared/lib/currency";

const percent = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/**
 * Tenths of a percent of `difference` over `base`, rounded half away from
 * zero on the absolute value. Integer arithmetic keeps exact halves such as
 * 0,25% from being lost to floating point.
 */
function absoluteTenthsOfPercent(difference: number, base: number): number {
  const numerator = BigInt(Math.abs(difference)) * 2000n + BigInt(base);
  return Number(numerator / (2n * BigInt(base)));
}

/**
 * The change of a total over the previous one as `+14,5%`, `−3,2%` or
 * `0,0%`; nothing when the previous total is zero. The sign follows the
 * difference in cents, so the text never depends on color.
 */
export function formatWeeklyChange(
  totalCents: number,
  previousTotalCents: number,
): string | undefined {
  if (previousTotalCents === 0) return undefined;

  const difference = totalCents - previousTotalCents;
  const shown = `${percent.format(
    absoluteTenthsOfPercent(difference, Math.abs(previousTotalCents)) / 10,
  )}%`;
  if (difference > 0) return `+${shown}`;
  if (difference < 0) return `${MINUS_SIGN}${shown}`;
  return shown;
}
