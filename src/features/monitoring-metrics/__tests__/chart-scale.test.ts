import { describe, expect, it } from "vitest";

import { barPercent } from "../lib/chart-scale";

describe("chart scale", () => {
  it("keeps a small non-zero bar visible and a zero bar empty", () => {
    expect(barPercent(0, 50)).toBe(0);
    expect(barPercent(1, 1000)).toBe(2);
    expect(barPercent(25, 50)).toBe(50);
    expect(barPercent(80, 50)).toBe(100);
  });
});
