import { describe, expect, it } from "vitest";

import { addDays } from "@/shared/lib/civil-date";

import { bandOnChart, bandPosition, normalBand } from "../lib/normal-band";
import type { WeekSlot } from "../lib/week-series";

/** Thirteen weeks, oldest first, the last one being the newest. */
function slots(totals: (number | null)[]): WeekSlot[] {
  return totals.map((totalCents, index) => ({
    start: addDays("2026-09-07", 7 * index),
    totalCents,
  }));
}

const twelve = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => n * 100_000);

describe("normalBand", () => {
  it("takes the first and third quartiles of the twelve weeks before the newest", () => {
    expect(normalBand(slots([...twelve, 1_000_000]))).toEqual({
      lowCents: 375_000,
      highCents: 925_000,
    });
  });

  it("ignores the newest week and the order of the weeks", () => {
    const shuffled = [...twelve].reverse();

    expect(normalBand(slots([...shuffled, 99_999_999]))).toEqual({
      lowCents: 375_000,
      highCents: 925_000,
    });
  });

  it("rounds interpolated quartiles to whole cents", () => {
    // Q1 sits three quarters of the way from the 3rd to the 4th value and
    // Q3 a quarter of the way from the 9th to the 10th.
    expect(normalBand(slots([0, 0, 0, 2, 2, 2, 2, 2, 2, 2, 2, 2, 0]))).toEqual({
      lowCents: 2,
      highCents: 2,
    });
    expect(normalBand(slots([0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 2, 2, 0]))).toEqual({
      lowCents: 0,
      highCents: 1,
    });
    expect(normalBand(slots([0, 0, 0, 3, 3, 3, 3, 3, 3, 3, 3, 3, 0]))).toEqual({
      lowCents: 2,
      highCents: 3,
    });
  });

  it("is absent when any of the twelve weeks has no data", () => {
    const totals: (number | null)[] = [...twelve, 1_000_000];
    totals[3] = null;

    expect(normalBand(slots(totals))).toBeUndefined();
  });

  it("does not need the newest week to have data", () => {
    expect(normalBand(slots([...twelve, null]))).toEqual({
      lowCents: 375_000,
      highCents: 925_000,
    });
  });
});

describe("bandPosition", () => {
  const band = { lowCents: 375_000, highCents: 925_000 };

  it("places a total below, within or above the band, its limits included", () => {
    expect(bandPosition(band, 374_999)).toBe("below");
    expect(bandPosition(band, 375_000)).toBe("within");
    expect(bandPosition(band, 500_000)).toBe("within");
    expect(bandPosition(band, 925_000)).toBe("within");
    expect(bandPosition(band, 925_001)).toBe("above");
  });
});

describe("bandOnChart", () => {
  it("places the band by its own limits on a chart that starts at zero", () => {
    expect(bandOnChart({ lowCents: 250, highCents: 750 }, 1_000)).toEqual({
      bottom: 0.25,
      height: 0.5,
    });
  });

  it("starts a band whose first quartile is negative at zero, up to its third quartile", () => {
    // A reversal week can pull Q1 under zero; only the part above zero is
    // drawn, so the strip ends at Q3 instead of covering a whole Q3 - Q1.
    expect(bandOnChart({ lowCents: -400, highCents: 600 }, 1_000)).toEqual({
      bottom: 0,
      height: 0.6,
    });
  });

  it("draws nothing for a band entirely below zero", () => {
    expect(bandOnChart({ lowCents: -500, highCents: -100 }, 1_000)).toEqual({
      bottom: 0,
      height: 0,
    });
  });
});
