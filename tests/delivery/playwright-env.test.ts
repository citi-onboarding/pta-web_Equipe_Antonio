// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { envSchema } from "@/shared/lib/env/schema";

describe("Playwright webServer environment", () => {
  it("sets every VITE source key in the shared webServer environment", () => {
    const config = fs.readFileSync(
      path.join(process.cwd(), "playwright.config.ts"),
      "utf8",
    );
    const sharedEnv =
      config.match(/const browserEnv = \{([\s\S]*?)\n\};/)?.[1] ?? "";
    const sourceKeys = Object.keys(envSchema.shape).filter((key) =>
      key.endsWith("_SOURCE"),
    );
    expect(config.match(/env: browserEnv/g)).toHaveLength(1);
    expect(config).toContain("env: {");
    for (const key of sourceKeys)
      expect(sharedEnv, `${key} missing`).toContain(`${key}:`);
  });
});
