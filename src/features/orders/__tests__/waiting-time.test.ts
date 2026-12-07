import { describe, expect, it } from "vitest";

import { waitingLabel } from "../lib/waiting-time";

const now = new Date("2026-12-06T12:00:00.000Z");
const ago = (seconds: number) =>
  new Date(now.getTime() - seconds * 1000).toISOString();

describe("waiting label", () => {
  it.each([
    [0, "há menos de 1 min"],
    [59, "há menos de 1 min"],
    [60, "há 1 min"],
    [59 * 60, "há 59 min"],
    [60 * 60, "há 1 h"],
    [23 * 3600 + 59 * 60, "há 23 h"],
    [24 * 3600, "há 1 d"],
    [3 * 24 * 3600 + 5, "há 3 d"],
  ])("reads %i seconds as %s", (seconds, label) => {
    expect(waitingLabel(ago(seconds), now)).toBe(label);
  });

  it("reads a time in the future (clock skew) as less than a minute", () => {
    expect(waitingLabel(ago(-120), now)).toBe("há menos de 1 min");
  });

  it("accepts a timestamp with 7 fractional digits like the order history", () => {
    expect(waitingLabel("2026-12-06T11:57:00.1234567Z", now)).toBe("há 2 min");
  });
});
