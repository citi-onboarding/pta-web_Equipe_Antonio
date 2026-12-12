import { describe, expect, it } from "vitest";

import {
  ageTone,
  urgencyPercent,
  filterQueue,
  isLate,
  queueTotals,
  sortQueue,
} from "../lib/finance-queue-view";
import type { FinanceQueueOrder } from "../types/finance";

const now = new Date("2026-12-10T12:00:00.000Z");

function order(
  name: string,
  forwardedAt: string,
  extra: Partial<FinanceQueueOrder> = {},
): FinanceQueueOrder {
  return {
    id: "7f0c3a52-2f1e-4d45-8d3b-6a4a9d7a1e01",
    customer: { code: "C001", companyName: name },
    seller: "Patrícia Lins",
    totalCents: 100,
    availableCents: 0,
    exceedsCents: 0,
    creditLimitCents: 100,
    exceedsBasisPoints: 0,
    withinApprovalCeiling: true,
    justification: "x",
    forwardedAt,
    ...extra,
  };
}

const fresh = order("Zênite", "2026-12-10T08:00:00.000Z");
const old = order("Alfa", "2026-12-01T08:00:00.000Z", {
  exceedsCents: 500,
  withinApprovalCeiling: false,
});
const mid = order("Lume", "2026-12-07T08:00:00.000Z", { exceedsCents: 900 });

describe("finance queue view", () => {
  it("marks only seven days or more as late", () => {
    expect(isLate(old, now)).toBe(true);
    expect(isLate(mid, now)).toBe(false);
    expect(ageTone(old, now)).toBe("bad");
    expect(ageTone(fresh, now)).toBe("neutral");
  });

  it("totals the strip", () => {
    expect(queueTotals([fresh, old, mid], now)).toMatchObject({
      count: 3,
      late: 1,
      board: 1,
      excessCents: 1400,
      oldest: old,
    });
    expect(queueTotals([], now).oldest).toBeNull();
  });

  it("filters by situation and by search without accents or case", () => {
    const all = [fresh, old, mid];
    expect(filterQueue(all, "board", "", now)).toEqual([old]);
    expect(filterQueue(all, "within", "", now)).toEqual([fresh, mid]);
    expect(filterQueue(all, "late", "", now)).toEqual([old]);
    expect(filterQueue(all, "all", "zenite", now)).toEqual([fresh]);
    expect(filterQueue(all, "all", "PATRICIA", now)).toHaveLength(3);
  });

  it("sorts without changing the input", () => {
    const all = [fresh, old, mid];
    expect(sortQueue(all, "oldest")).toEqual(all);
    expect(sortQueue(all, "newest")).toEqual([fresh, mid, old]);
    expect(sortQueue(all, "excess")).toEqual([mid, old, fresh]);
    expect(all).toEqual([fresh, old, mid]);
  });

  it("takes the accent from blue to red in ten days", () => {
    expect(urgencyPercent(fresh, now)).toBe(0);
    expect(urgencyPercent(old, now)).toBe(90);
    expect(urgencyPercent(order("X", "2026-11-01T00:00:00.000Z"), now)).toBe(
      100,
    );
  });
});
