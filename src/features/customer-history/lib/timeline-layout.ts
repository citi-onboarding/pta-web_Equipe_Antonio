import { addDays, daysBetween } from "@/shared/lib/civil-date";
import type { CivilDate } from "@/shared/lib/civil-date";

const MONTHS = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
];

export type MonthBucket = {
  from: CivilDate;
  leftPct: number;
  widthPct: number;
  label: string;
};

/** Position of a date inside the window, from 0 to 100. */
export function datePercent(
  windowStart: CivilDate,
  asOf: CivilDate,
  date: CivilDate,
): number {
  const span = Math.max(1, daysBetween(windowStart, asOf));
  return (daysBetween(windowStart, date) / span) * 100;
}

/** Calendar months covering the window; the first and last may be partial. */
export function buildMonthBuckets(
  windowStart: CivilDate,
  asOf: CivilDate,
): MonthBucket[] {
  const firsts: CivilDate[] = [];
  for (let day = windowStart; day <= asOf; day = addDays(day, 1)) {
    if (day.endsWith("-01") && day > windowStart) firsts.push(day);
  }
  const edges = [windowStart, ...firsts, asOf];
  return edges.slice(0, -1).map((from, index) => {
    const left = datePercent(windowStart, asOf, from);
    const right = datePercent(windowStart, asOf, edges[index + 1]);
    return {
      from,
      leftPct: left,
      widthPct: right - left,
      label: MONTHS[Number(from.slice(5, 7)) - 1],
    };
  });
}

/** Index of the month bucket that holds the date. */
export function bucketIndex(
  buckets: readonly MonthBucket[],
  date: CivilDate,
): number {
  let found = 0;
  buckets.forEach((bucket, index) => {
    if (bucket.from <= date) found = index;
  });
  return found;
}

/** Short currency label for an axis, such as "R$ 334 mil". */
export function compactCents(cents: number): string {
  const reais = cents / 100;
  if (reais >= 1_000_000) {
    return `R$ ${(reais / 1_000_000).toFixed(1).replace(".", ",")} mi`;
  }
  if (reais >= 1_000) return `R$ ${Math.round(reais / 1_000)} mil`;
  return `R$ ${Math.round(reais)}`;
}
