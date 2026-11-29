import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { usePortalClients } from "./portal-clients";

describe("usePortalClients", () => {
  it("fails with a clear message when used outside the portal clients provider", () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    try {
      expect(() => renderHook(() => usePortalClients())).toThrow(
        "Portal API clients are missing.",
      );
    } finally {
      consoleError.mockRestore();
    }
  });
});
