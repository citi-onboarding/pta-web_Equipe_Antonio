import { describe, expect, it } from "vitest";

import {
  bucketIndex,
  buildMonthBuckets,
  compactCents,
  datePercent,
} from "./timeline-layout";

describe("timeline layout", () => {
  it("places dates across the window", () => {
    expect(datePercent("2026-01-01", "2026-01-11", "2026-01-01")).toBe(0);
    expect(datePercent("2026-01-01", "2026-01-11", "2026-01-06")).toBe(50);
    expect(datePercent("2026-01-01", "2026-01-11", "2026-01-11")).toBe(100);
  });

  it("splits the window into calendar months that fill it", () => {
    const buckets = buildMonthBuckets("2026-01-15", "2026-03-10");
    expect(buckets.map(({ label }) => label)).toEqual(["jan", "fev", "mar"]);
    const total = buckets.reduce((sum, { widthPct }) => sum + widthPct, 0);
    expect(total).toBeCloseTo(100);
    expect(bucketIndex(buckets, "2026-02-20")).toBe(1);
    expect(bucketIndex(buckets, "2026-03-10")).toBe(2);
  });

  it("shortens currency for the axis", () => {
    expect(compactCents(33_420_304)).toBe("R$ 334 mil");
    expect(compactCents(250_000_000)).toBe("R$ 2,5 mi");
    expect(compactCents(45_000)).toBe("R$ 450");
  });
});
