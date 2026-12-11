// @vitest-environment node
import { describe, expect, it } from "vitest";
import { envSchema } from "@/shared/lib/env/schema";

import config from "../../playwright.config";

describe("Playwright webServer environment", () => {
  it("S3-41-A4 pins the sample and API source values in both web servers", () => {
    const sampleSources = Object.fromEntries(
      Object.keys(envSchema.shape)
        .filter((key) => key.endsWith("_SOURCE"))
        .map((key) => [key, "example"]),
    );

    expect(config.webServer).toEqual([
      expect.objectContaining({ env: expect.objectContaining(sampleSources) }),
      expect.objectContaining({
        env: expect.objectContaining({
          ...sampleSources,
          VITE_ORDERS_SOURCE: "api",
          VITE_CUSTOMER_LOOKUP_SOURCE: "api",
        }),
      }),
    ]);
  });
});
