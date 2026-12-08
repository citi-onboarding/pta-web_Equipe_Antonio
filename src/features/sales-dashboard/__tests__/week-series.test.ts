import { describe, expect, it } from "vitest";

import { addDays } from "@/shared/lib/civil-date";

import {
  CHART_WEEKS,
  canGoToOlderWeeks,
  weekSlots,
  windowNewestWeek,
  windowRequestStarts,
} from "../lib/week-series";
import type { WeekAnswer } from "../lib/week-series";
import type { WeeklyRevenue } from "../types/sales-dashboard";

const newest = "2026-11-30";

/** An answer for the week of `start`, worth `index` thousand reais, with its previous week. */
function covered(start: string, total: number, previous: number): WeekAnswer {
  const revenue: WeeklyRevenue = {
    week: { start, end: addDays(start, 6) },
    previousWeek: { start: addDays(start, -7), end: addDays(start, -1) },
    totalCents: total,
    previousTotalCents: previous,
    bySeller: [],
    byState: [],
  };
  return { status: "covered", revenue };
}

/** Seven covered answers where week k before the newest totals (k + 1) * 1000. */
function allCovered(): WeekAnswer[] {
  return windowRequestStarts(newest).map((start, index) =>
    covered(start, (2 * index + 1) * 1000, (2 * index + 2) * 1000),
  );
}

describe("windowRequestStarts", () => {
  it("asks for the newest week and every second week before it", () => {
    expect(windowRequestStarts(newest)).toEqual([
      "2026-11-30",
      "2026-11-16",
      "2026-11-02",
      "2026-10-19",
      "2026-10-05",
      "2026-09-21",
      "2026-09-07",
    ]);
  });
});

describe("windowNewestWeek", () => {
  it("moves thirteen weeks back for each older window", () => {
    expect(windowNewestWeek(newest, 0)).toBe("2026-11-30");
    expect(windowNewestWeek(newest, 1)).toBe("2026-08-31");
    expect(windowNewestWeek(newest, 2)).toBe("2026-06-01");
  });
});

describe("weekSlots", () => {
  it("reads thirteen weeks, oldest first, from seven answers", () => {
    const slots = weekSlots(newest, allCovered());

    expect(slots).toHaveLength(CHART_WEEKS);
    expect(slots[0]).toEqual({ start: "2026-09-07", totalCents: 13_000 });
    expect(slots[1]).toEqual({ start: "2026-09-14", totalCents: 12_000 });
    expect(slots[11]).toEqual({ start: "2026-11-23", totalCents: 2_000 });
    expect(slots[12]).toEqual({ start: "2026-11-30", totalCents: 1_000 });
  });

  it("keeps a covered zero as a real zero", () => {
    const answers = allCovered();
    answers[0] = covered(newest, 0, 0);

    const slots = weekSlots(newest, answers);

    expect(slots[12].totalCents).toBe(0);
    expect(slots[11].totalCents).toBe(0);
  });

  it("drops a week without data, the week before it and the week read after it", () => {
    const answers = allCovered();
    answers[5] = { status: "not-covered" };
    answers[6] = { status: "not-covered" };

    const totals = weekSlots(newest, answers).map((slot) => slot.totalCents);

    // 07/09, 14/09, 21/09 and 28/09 (the previous total of 05/10) are gone;
    // 05/10 keeps its own total.
    expect(totals.slice(0, 4)).toEqual([null, null, null, null]);
    expect(totals[4]).toBe(9_000);
    expect(totals.slice(5)).not.toContain(null);
  });

  it("drops only the newest pair's neighbor when the newest request has data", () => {
    const answers = allCovered();
    answers[1] = { status: "not-covered" };

    const totals = weekSlots(newest, answers).map((slot) => slot.totalCents);

    // 16/11 and 09/11 have no data; 23/11 was read from a previous total.
    expect(totals[12]).toBe(1_000);
    expect(totals.slice(9, 12)).toEqual([null, null, null]);
  });

  it("drops a failed week, the week read from its answer and the week read before it", () => {
    const answers = allCovered();
    answers[3] = { status: "failed" };

    const totals = weekSlots(newest, answers).map((slot) => slot.totalCents);

    // 19/10 failed: 19/10 and 12/10 have no bar, and neither has 26/10, read
    // from the previous total of 02/11 without knowing 19/10 had data.
    expect(totals[8]).toBe(5_000);
    expect(totals.slice(5, 8)).toEqual([null, null, null]);
    expect(totals[4]).toBe(9_000);
  });

  it("never draws the zero read before a request that failed", () => {
    const answers = allCovered();
    const start = windowRequestStarts(newest)[4];
    // The API answers zero for the week before its history.
    answers[4] = covered(start, 9_000, 0);
    answers[5] = { status: "failed" };

    const slots = weekSlots(newest, answers);

    expect(slots[3]).toEqual({ start: addDays(start, -7), totalCents: null });
    expect(slots[4].totalCents).toBe(9_000);
  });

  it("draws nothing for a request that has not answered", () => {
    const answers = allCovered();
    answers[2] = { status: "pending" };

    const totals = weekSlots(newest, answers).map((slot) => slot.totalCents);

    expect(totals[8]).toBeNull();
    expect(totals[7]).toBeNull();
  });
});

describe("canGoToOlderWeeks", () => {
  it("allows it only when every request of the window answered with figures", () => {
    expect(canGoToOlderWeeks(allCovered())).toBe(true);

    for (const status of ["not-covered", "failed", "pending"] as const) {
      const answers = allCovered();
      answers[6] = { status };
      expect(canGoToOlderWeeks(answers)).toBe(false);
    }
  });
});
