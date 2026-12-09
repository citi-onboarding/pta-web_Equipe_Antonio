import { addDays } from "@/shared/lib/civil-date";
import type { CivilDate } from "@/shared/lib/civil-date";

import type { WeeklyRevenue } from "../types/sales-dashboard";

/** Bars on the weekly chart. */
export const CHART_WEEKS = 13;

/**
 * Each answer carries its week and the week before it, so every second week
 * is enough: the newest week and the 2, 4, …, 12 weeks before it.
 */
const REQUEST_STEPS = [0, 2, 4, 6, 8, 10, 12] as const;

/** What one weekly request of the chart has answered so far. */
export type WeekAnswer =
  | { status: "pending" }
  | { status: "covered"; revenue: WeeklyRevenue }
  | { status: "not-covered" }
  | { status: "failed" };

/** One bar of the chart: `totalCents` is null when there is no bar to draw. */
export type WeekSlot = { start: CivilDate; totalCents: number | null };

/** Mondays of the window's requests, newest first. */
export function windowRequestStarts(newestWeek: CivilDate): CivilDate[] {
  return REQUEST_STEPS.map((step) => addDays(newestWeek, -7 * step));
}

/** Newest week of the window `offset` windows before the latest closed week. */
export function windowNewestWeek(
  latestWeek: CivilDate,
  offset: number,
): CivilDate {
  return addDays(latestWeek, -7 * CHART_WEEKS * offset);
}

/**
 * The thirteen weeks of the window, oldest first. A week without data never
 * becomes a zero. The API answers a previous total of zero for the week
 * before its history, so a week read from a previous total is kept only when
 * the request for the week before it answered with figures: a `not_covered`,
 * failed or pending request there removes it. A request that did not answer
 * with figures also removes its own week.
 */
export function weekSlots(
  newestWeek: CivilDate,
  answers: readonly WeekAnswer[],
): WeekSlot[] {
  // Indexed by weeks before the newest; index 13 is read but not drawn.
  const totals: (number | null)[] = Array.from(
    { length: CHART_WEEKS + 1 },
    () => null,
  );
  answers.forEach((answer, index) => {
    if (answer.status !== "covered") return;
    const step = REQUEST_STEPS[index];
    totals[step] = answer.revenue.totalCents;
    const before = answers[index + 1];
    if (before === undefined || before.status === "covered")
      totals[step + 1] = answer.revenue.previousTotalCents;
  });

  return Array.from({ length: CHART_WEEKS }, (_, position) => {
    const weeksBefore = CHART_WEEKS - 1 - position;
    return {
      start: addDays(newestWeek, -7 * weeksBefore),
      totalCents: totals[weeksBefore],
    };
  });
}

/** Older weeks are reachable only when the whole window answered with figures. */
export function canGoToOlderWeeks(answers: readonly WeekAnswer[]): boolean {
  return answers.every((answer) => answer.status === "covered");
}
