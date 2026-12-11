import { describe, expect, it } from "vitest";

import {
  delayTone,
  filterOverdue,
  oldestDueOn,
  overdueOverview,
  sortOverdue,
} from "../lib/overdue-summary";
import type { OverdueCustomer } from "../types/sales-dashboard";

function customer(
  code: string,
  companyName: string,
  overdueCents: number,
  dueOns: string[],
  maxDaysOverdue: number,
): OverdueCustomer {
  return {
    customerCode: code,
    companyName,
    seller: "Seller A",
    state: "PE",
    overdueCents,
    maxDaysOverdue,
    receivables: dueOns.map((dueOn, index) => ({
      number: index + 1,
      amountCents: overdueCents / dueOns.length,
      dueOn,
      daysOverdue: maxDaysOverdue,
    })),
  };
}

const a = customer("A-1", "Ânfora Luz", 5_000, ["2026-11-01"], 20);
const b = customer("B-1", "Brasa Cabos", 9_000, ["2026-11-01"], 20);
const c = customer(
  "C-1",
  "Cobre Norte",
  1_000,
  ["2026-11-20", "2026-10-02"],
  40,
);

describe("overdue summary", () => {
  it("sums the portfolio and finds the longest delay", () => {
    expect(overdueOverview([a, b, c])).toEqual({
      totalCents: 15_000,
      customerCount: 3,
      receivableCount: 4,
      oldest: c,
    });
    expect(overdueOverview([]).oldest).toBeUndefined();
  });

  it("breaks ties of days by amount and of amount by days", () => {
    expect(sortOverdue([a, b, c], "days").map((x) => x.customerCode)).toEqual([
      "C-1",
      "B-1",
      "A-1",
    ]);
    expect(sortOverdue([c, a, b], "amount").map((x) => x.customerCode)).toEqual(
      ["B-1", "A-1", "C-1"],
    );
    expect(sortOverdue([c, b, a], "name").map((x) => x.customerCode)).toEqual([
      "A-1",
      "B-1",
      "C-1",
    ]);
  });

  it("finds a customer by name without accents or by code", () => {
    expect(filterOverdue([a, b, c], " anfora ")).toEqual([a]);
    expect(filterOverdue([a, b, c], "c-1")).toEqual([c]);
    expect(filterOverdue([a, b, c], "   ")).toHaveLength(3);
  });

  it("marks a delay as serious only past 30 days", () => {
    expect(delayTone(30)).toBe("warn");
    expect(delayTone(31)).toBe("bad");
  });

  it("dates the oldest overdue title", () => {
    expect(oldestDueOn(c)).toBe("2026-10-02");
  });
});
