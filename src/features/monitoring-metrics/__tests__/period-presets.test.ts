import { describe, expect, it } from "vitest";

import {
  activePreset,
  periodPresets,
  presetPeriod,
} from "../lib/period-presets";

const [current, three, , twelve] = periodPresets;

describe("period presets", () => {
  it("ends at the current month and spans the preset's months", () => {
    expect(presetPeriod(current!, "2026-12")).toEqual({
      from: "2026-12",
      to: "2026-12",
    });
    expect(presetPeriod(three!, "2026-12")).toEqual({
      from: "2026-10",
      to: "2026-12",
    });
    expect(presetPeriod(twelve!, "2026-12")).toEqual({
      from: "2026-01",
      to: "2026-12",
    });
  });

  it("never starts before the first month the portal can show", () => {
    expect(presetPeriod(twelve!, "2025-03").from).toBe("2025-01");
  });

  it("recognises the preset a period equals and none otherwise", () => {
    expect(
      activePreset({ from: "2026-10", to: "2026-12" }, "2026-12")?.label,
    ).toBe("3 meses");
    expect(activePreset({ from: "2026-09", to: "2026-12" }, "2026-12")).toBe(
      undefined,
    );
  });
});
