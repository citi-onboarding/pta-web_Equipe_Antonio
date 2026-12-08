import { describe, expect, it } from "vitest";

import { addDays } from "@/shared/lib/civil-date";

import {
  getExampleOverdueCustomers,
  getExampleWeeklyRevenue,
} from "../lib/example-sales-dashboard";
import { isWeekNotCovered, WeekNotCoveredError } from "../lib/week-coverage";
import {
  overdueCustomersSchema,
  weeklyRevenueSchema,
} from "../types/sales-dashboard";

// Wednesday 2026-12-02 12:00 in Recife; the last closed week starts 2026-11-23.
const now = Date.UTC(2026, 11, 2, 15, 0);

describe("example weekly revenue", () => {
  it("opens on the last closed week in Recife", async () => {
    const revenue = await getExampleWeeklyRevenue(undefined, now);

    expect(revenue.week).toEqual({ start: "2026-11-23", end: "2026-11-29" });
    expect(revenue.previousWeek).toEqual({
      start: "2026-11-16",
      end: "2026-11-22",
    });
  });

  it("answers every covered week in the API's validated shape", async () => {
    for (const weekStart of ["2026-11-02", "2026-11-09", "2026-11-23"]) {
      const revenue = await getExampleWeeklyRevenue(weekStart, now);

      expect(weeklyRevenueSchema.parse(revenue)).toEqual(revenue);
      expect(revenue.week).toEqual({
        start: weekStart,
        end: addDays(weekStart, 6),
      });
      expect(revenue.previousWeek.start).toBe(addDays(weekStart, -7));
    }
  });

  it("adds up its breakdowns and orders them like the API", async () => {
    const revenue = await getExampleWeeklyRevenue("2026-11-16", now);
    const sum = (rows: { totalCents: number }[]) =>
      rows.reduce((total, row) => total + row.totalCents, 0);

    expect(revenue.bySeller.length).toBeGreaterThanOrEqual(2);
    expect(sum(revenue.bySeller)).toBe(revenue.totalCents);
    expect(sum(revenue.byState)).toBe(revenue.totalCents);
    for (const rows of [revenue.bySeller, revenue.byState]) {
      const totals = rows.map((row) => row.totalCents);
      expect(totals).toEqual([...totals].sort((a, b) => b - a));
    }
  });

  it("changes from one week to the next", async () => {
    const first = await getExampleWeeklyRevenue("2026-11-09", now);
    const second = await getExampleWeeklyRevenue("2026-11-16", now);

    expect(second.previousTotalCents).toBe(first.totalCents);
    expect(second.totalCents).not.toBe(first.totalCents);
  });
});

describe("example weekly coverage", () => {
  // Monday 2026-11-30 00:00 in Recife: the last closed week starts 2026-11-23,
  // so the sample covers the fourteen weeks from 2026-08-24 to 2026-11-23.
  const mondayInRecife = Date.UTC(2026, 10, 30, 3, 0);

  it("starts on the thirteenth week before the last closed week, compared with zero", async () => {
    const revenue = await getExampleWeeklyRevenue("2026-08-24", mondayInRecife);

    expect(weeklyRevenueSchema.parse(revenue)).toEqual(revenue);
    expect(revenue.totalCents).toBeGreaterThan(0);
    expect(revenue.previousTotalCents).toBe(0);
    for (const row of [...revenue.bySeller, ...revenue.byState])
      expect(row.previousTotalCents).toBe(0);
  });

  it("refuses the week before its first week as a week without data", async () => {
    const failure = await getExampleWeeklyRevenue(
      "2026-08-17",
      mondayInRecife,
    ).then(
      () => undefined,
      (error: unknown) => error as Error,
    );

    expect(failure).toBeInstanceOf(WeekNotCoveredError);
    expect(failure && isWeekNotCovered(failure)).toBe(true);
  });

  it("keeps every covered week chained to the one before it", async () => {
    let previous = await getExampleWeeklyRevenue("2026-08-24", mondayInRecife);
    for (let step = 1; step < 14; step += 1) {
      const revenue = await getExampleWeeklyRevenue(
        addDays("2026-08-24", 7 * step),
        mondayInRecife,
      );
      expect(revenue.previousTotalCents).toBe(previous.totalCents);
      expect(revenue.totalCents).not.toBe(previous.totalCents);
      previous = revenue;
    }
    expect(previous.week.start).toBe("2026-11-23");
  });
});

describe("example overdue customers", () => {
  it("is consistent and ordered like the API", async () => {
    const overdue = await getExampleOverdueCustomers(now);

    expect(overdueCustomersSchema.parse(overdue)).toEqual(overdue);
    expect(overdue.asOf).toBe("2026-12-02");
    expect(new Set(overdue.customers.map((c) => c.seller)).size).toBe(2);
    expect(
      overdue.customers.some((customer) => customer.receivables.length > 1),
    ).toBe(true);

    const delays = overdue.customers.map((customer) => customer.maxDaysOverdue);
    expect(delays).toEqual([...delays].sort((a, b) => b - a));
    for (const customer of overdue.customers) {
      const amounts = customer.receivables.map((r) => r.amountCents);
      expect(customer.overdueCents).toBe(amounts.reduce((a, b) => a + b, 0));
      expect(customer.maxDaysOverdue).toBe(
        Math.max(...customer.receivables.map((r) => r.daysOverdue)),
      );
      for (const receivable of customer.receivables) {
        expect(receivable.dueOn).toBe(
          addDays(overdue.asOf, -receivable.daysOverdue),
        );
      }
    }
  });
});

describe("example identifiers", () => {
  it("uses receivable numbers far below the DistriLux title range", async () => {
    // titulos.csv numbers its receivables from 893950 to 902209 (checked on
    // 2026-11-29); sample numbers below 1000 can never look like real ones.
    const overdue = await getExampleOverdueCustomers(now);
    const numbers = overdue.customers.flatMap((customer) =>
      customer.receivables.map((receivable) => receivable.number),
    );

    expect(numbers.length).toBeGreaterThan(0);
    for (const number of numbers) {
      expect(number).toBeLessThan(1000);
    }
  });
});
