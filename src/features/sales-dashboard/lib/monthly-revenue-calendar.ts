export const MONTHLY_REVENUE_START_YEAR = 2025;

/** Zero-based position of a YYYY-MM month in the monthly revenue series. */
export function monthOffsetFromSeriesStart(month: string) {
  const year = Number(month.slice(0, 4));
  const monthOfYear = Number(month.slice(5));
  return (year - MONTHLY_REVENUE_START_YEAR) * 12 + monthOfYear - 1;
}
