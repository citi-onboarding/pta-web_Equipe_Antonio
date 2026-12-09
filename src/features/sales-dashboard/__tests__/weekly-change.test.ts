import { describe, expect, it } from "vitest";

import { formatWeeklyChange } from "../lib/weekly-change";

const MINUS = "−";

describe("formatWeeklyChange", () => {
  it("shows a rise as a signed percentage with one decimal", () => {
    expect(formatWeeklyChange(18_450_000, 16_120_000)).toBe("+14,5%");
  });

  it("shows a fall with the typographic minus sign", () => {
    expect(formatWeeklyChange(2_903_250, 3_000_000)).toBe(`${MINUS}3,2%`);
  });

  it("rounds exact halves away from zero in both directions", () => {
    expect(formatWeeklyChange(10_025, 10_000)).toBe("+0,3%");
    expect(formatWeeklyChange(9_975, 10_000)).toBe(`${MINUS}0,3%`);
  });

  it("shows no sign when the difference is zero cents", () => {
    expect(formatWeeklyChange(500_000, 500_000)).toBe("0,0%");
  });

  it("follows the sign of the difference when the percentage rounds to zero", () => {
    expect(formatWeeklyChange(10_000_100, 10_000_000)).toBe("+0,0%");
    expect(formatWeeklyChange(9_999_900, 10_000_000)).toBe(`${MINUS}0,0%`);
  });

  it("groups thousands in large percentages", () => {
    expect(formatWeeklyChange(1_235_500, 1_000)).toBe("+123.450,0%");
  });

  it("shows no percentage when the previous total is zero", () => {
    for (const total of [125_000, 0]) {
      expect(formatWeeklyChange(total, 0)).toBeUndefined();
    }
  });
});
