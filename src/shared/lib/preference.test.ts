import { afterEach, describe, expect, it } from "vitest";

import { blockLocalStorage } from "@/shared/testing/blocked-local-storage";

import { readPreference, writePreference } from "./preference";

const values = ["open", "closed"] as const;

afterEach(() => localStorage.clear());

describe("preference", () => {
  it("returns what was stored", () => {
    writePreference("distrilux.menu", "open");

    expect(readPreference("distrilux.menu", values)).toBe("open");
    expect(Object.keys(localStorage)).toEqual(["distrilux.menu"]);
  });

  it("returns nothing for an absent or unknown value", () => {
    expect(readPreference("distrilux.menu", values)).toBeNull();

    localStorage.setItem("distrilux.menu", "half-open");
    expect(readPreference("distrilux.menu", values)).toBeNull();
  });

  it("forgets a value", () => {
    writePreference("distrilux.menu", "open");
    writePreference("distrilux.menu", null);

    expect(localStorage).toHaveLength(0);
  });

  it("tolerates blocked storage", () => {
    const restore = blockLocalStorage();

    try {
      expect(() => writePreference("distrilux.menu", "open")).not.toThrow();
      expect(() => writePreference("distrilux.menu", null)).not.toThrow();
      expect(readPreference("distrilux.menu", values)).toBeNull();
    } finally {
      restore();
    }
  });
});
