import { describe, expect, it } from "vitest";

import {
  customerCount,
  formatCompactCents,
  weekRangeLabel,
} from "../lib/week-label";

const spaces = (text: string) => text.replace(/\s/g, " ");

describe("weekRangeLabel", () => {
  it("names a week by day and month", () => {
    expect(weekRangeLabel("2026-11-30")).toBe("30/11 a 06/12");
  });

  it("adds both years when the week crosses New Year", () => {
    expect(weekRangeLabel("2026-12-28")).toBe("28/12/2026 a 03/01/2027");
  });
});

describe("formatCompactCents", () => {
  it.each([
    [1_100_000, "R$ 11 mil"],
    [43_874_166, "R$ 438,7 mil"],
    [120_000_000, "R$ 1,2 mi"],
    [0, "R$ 0"],
  ])("writes %i cents as %s", (cents, text) => {
    expect(spaces(formatCompactCents(cents))).toBe(text);
  });
});

describe("customerCount", () => {
  it.each([
    [0, "0 clientes"],
    [1, "1 cliente"],
    [3, "3 clientes"],
  ])("writes %i as %s", (count, text) => {
    expect(customerCount(count)).toBe(text);
  });
});
