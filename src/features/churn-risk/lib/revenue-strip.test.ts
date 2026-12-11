import { describe, expect, it } from "vitest";

import type { ChurnRiskCustomer } from "../types/churn-risk";
import {
  computePurchaseRhythm,
  recentPurchaseDays,
  rhythmDots,
  rhythmPosition,
} from "./purchase-rhythm";
import { maxStripBlocks, splitStripCustomers } from "./revenue-strip";

function customer(code: string, revenue12mCents: number) {
  return {
    customerCode: code,
    revenue12mCents,
  } as unknown as ChurnRiskCustomer;
}

describe("splitStripCustomers", () => {
  it("keeps the top earners and groups the rest", () => {
    const list = [10, 50, 30, 0, 20].map((v, i) => customer(`C${i}`, v * 100));
    const { shown, rest, restCents } = splitStripCustomers(list, 2);
    expect(shown.map((c) => c.customerCode)).toEqual(["C0", "C1"]);
    expect(rest.map((c) => c.customerCode)).toEqual(["C2", "C4"]);
    expect(restCents).toBe(5000);
  });

  it("scales the block count with the width", () => {
    expect(maxStripBlocks(400)).toBe(4);
    expect(maxStripBlocks(1200)).toBe(8);
    expect(maxStripBlocks(0)).toBe(8);
  });
});

describe("computePurchaseRhythm", () => {
  it("positions the last purchase on the 180-day axis", () => {
    expect(computePurchaseRhythm("2026-09-11", "2026-12-10")).toEqual({
      daysSince: 90,
      lastPurchasePct: 50,
    });
  });

  it("clamps old purchases and handles no purchase", () => {
    expect(
      computePurchaseRhythm("2025-01-01", "2026-12-10").lastPurchasePct,
    ).toBe(0);
    expect(computePurchaseRhythm(null, "2026-12-10").daysSince).toBeNull();
  });
});

describe("strip order", () => {
  it("keeps the given order and skips customers without revenue", () => {
    const list = [customer("A", 1000), customer("B", 0), customer("C", 5000)];
    const { shown } = splitStripCustomers(list, 8);
    expect(shown.map((c) => c.customerCode)).toEqual(["A", "C"]);
  });
});

describe("fixed purchase timeline", () => {
  it("positions dates on the 180-day axis", () => {
    expect(rhythmPosition("2026-12-10", "2026-12-10")).toBe(100);
    expect(rhythmPosition("2026-06-13", "2026-12-10")).toBeCloseTo(0, 5);
    expect(rhythmPosition("2025-01-01", "2026-12-10")).toBe(0);
  });

  it("keeps the 4 most recent distinct purchase days", () => {
    const days = [
      "2026-01-01",
      "2026-03-01",
      "2026-03-01",
      "2026-05-01",
      "2026-06-01",
      "2026-07-01",
      "2027-01-01",
    ];
    expect(recentPurchaseDays(days, "2026-12-10")).toEqual([
      "2026-07-01",
      "2026-06-01",
      "2026-05-01",
      "2026-03-01",
    ]);
  });

  it("falls back to the last purchase while the record is not loaded", () => {
    expect(rhythmDots("2026-11-01", undefined, "2026-12-10")).toEqual([
      "2026-11-01",
    ]);
    expect(rhythmDots(null, undefined, "2026-12-10")).toEqual([]);
  });
});
