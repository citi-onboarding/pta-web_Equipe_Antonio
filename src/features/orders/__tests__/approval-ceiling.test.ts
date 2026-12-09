import { describe, expect, it } from "vitest";

import {
  boardNotice,
  exampleCeiling,
  formatExceededPercent,
} from "../lib/approval-ceiling";

describe("S3-12 approval ceiling figures", () => {
  it.each([
    [0, "0%"],
    [1500, "15%"],
    [2000, "20%"],
    [2001, "20,01%"],
    [3200, "32%"],
  ])("formats %s basis points as %s", (basisPoints, text) => {
    expect(formatExceededPercent(basisPoints)).toBe(text);
  });

  it("describes when the board must decide", () => {
    expect(boardNotice(3200)).toBe("Precisa da diretoria: passa 32% do limite");
    expect(boardNotice(null)).toBe(
      "Precisa da diretoria: o cliente está sem limite de crédito.",
    );
  });

  it.each([
    [10_000_000, 2_000_000, 2000, true],
    [10_000_000, 2_000_001, 2001, false],
    [0, 1, null, false],
    [0, 0, null, false],
    [3, 1, 3334, false],
    [-500, 1, null, false],
  ] as const)(
    "models the example ceiling for limit %s and excess %s",
    (limit, excess, exceedsBasisPoints, withinApprovalCeiling) => {
      expect(exampleCeiling(limit, excess)).toEqual({
        exceedsBasisPoints,
        withinApprovalCeiling,
      });
    },
  );
});
