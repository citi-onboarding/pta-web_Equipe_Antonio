import { describe, expect, it } from "vitest";

import {
  formatRecifeDateTime,
  formatRecifeFullDateTime,
  formatRecifeDayMonth,
  formatRecifeTime,
  isSameRecifeDay,
  parseAbsolute,
  parseWallClock,
  recifeDate,
} from "./datetime";

describe("parseWallClock", () => {
  it("preserves calendar fields independently of the machine timezone", () => {
    expect(parseWallClock("2024-05-10T12:30:45.12")).toBe(
      Date.UTC(2024, 4, 10, 12, 30, 45, 120),
    );
  });

  it("accepts leap days and rejects invalid calendar values", () => {
    expect(parseWallClock("2024-02-29T00:00:00")).toBe(Date.UTC(2024, 1, 29));
    expect(() => parseWallClock("2023-02-29T00:00:00")).toThrow(RangeError);
    expect(() => parseWallClock("2024-01-01T00:00:00Z")).toThrow(TypeError);
  });
});

describe("parseAbsolute", () => {
  it("converts Z and explicit offsets to Unix milliseconds", () => {
    expect(parseAbsolute("2024-01-01T00:00:00Z")).toBe(Date.UTC(2024, 0, 1));
    expect(parseAbsolute("2024-01-01T00:00:00-03:00")).toBe(
      Date.UTC(2024, 0, 1, 3),
    );
  });

  it("rejects missing offsets and invalid calendar values", () => {
    expect(() => parseAbsolute("2024-01-01T00:00:00")).toThrow(TypeError);
    expect(() => parseAbsolute("2024-02-30T00:00:00Z")).toThrow(RangeError);
    expect(() => parseAbsolute("2024-01-01T00:00:00+99:00")).toThrow(
      "absolute date is invalid",
    );
  });
});

describe("formatRecifeDateTime", () => {
  it.each(["2026-11-24T02:05:00Z", "2026-11-23T23:05:00-03:00"])(
    "shows the Recife calendar date for %s independently of the host timezone",
    (instant) => {
      expect(formatRecifeDateTime(parseAbsolute(instant))).toBe(
        "23/11 às 23h05",
      );
    },
  );
});

describe("formatRecifeFullDateTime", () => {
  it.each([
    ["2026-11-24T02:05:00Z", "23/11/2026 às 23h05"],
    ["2027-01-01T02:59:00Z", "31/12/2026 às 23h59"],
  ])("adds the Recife year to %s", (instant, text) => {
    expect(formatRecifeFullDateTime(parseAbsolute(instant))).toBe(text);
  });
});

describe("formatRecifeTime", () => {
  it.each([
    ["2026-12-05T18:40:00Z", "15:40"],
    ["2026-12-05T03:05:00Z", "00:05"],
    ["2026-12-05T02:59:00Z", "23:59"],
  ])("shows %s as %s in Recife", (instant, time) => {
    expect(formatRecifeTime(parseAbsolute(instant))).toBe(time);
  });
});

describe("isSameRecifeDay", () => {
  it.each([
    ["2026-12-05T03:00:00Z", "2026-12-06T02:59:00Z", true],
    ["2026-12-05T02:59:00Z", "2026-12-05T03:00:00Z", false],
    ["2026-12-05T18:40:00Z", "2026-12-06T12:00:00Z", false],
    ["2026-12-31T12:00:00Z", "2027-12-31T12:00:00Z", false],
  ])("compares %s and %s on the Recife calendar", (first, second, same) => {
    expect(isSameRecifeDay(parseAbsolute(first), parseAbsolute(second))).toBe(
      same,
    );
  });
});

describe("formatRecifeDayMonth", () => {
  it.each([
    ["2026-12-05T03:00:00Z", "05/12"],
    ["2026-12-05T02:59:00Z", "04/12"],
  ])("shows %s as %s in Recife", (instant, day) => {
    expect(formatRecifeDayMonth(parseAbsolute(instant))).toBe(day);
  });
});

describe("recifeDate", () => {
  it.each([
    ["2026-12-05T03:00:00Z", "2026-12-05"],
    ["2027-01-01T02:59:59Z", "2026-12-31"],
  ])("places %s on %s", (instant, date) => {
    expect(recifeDate(parseAbsolute(instant))).toBe(date);
  });
});
