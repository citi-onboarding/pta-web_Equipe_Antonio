import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Zod configuration", () => {
  it("validates objects without ever building code from strings", async () => {
    // A fresh Zod, so nothing it decided in another test is cached.
    vi.resetModules();
    const generate = vi.fn(Function);
    vi.stubGlobal("Function", generate);

    await import("./configure-zod");
    const { z } = await import("zod");
    const parsed = z.object({ name: z.string() }).parse({ name: "Ada" });

    expect(parsed).toEqual({ name: "Ada" });
    expect(z.config().jitless).toBe(true);
    expect(generate).not.toHaveBeenCalled();
  });
});
