// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { envSchema } from "@/shared/lib/env/schema";

describe("Playwright webServer environment", () => {
  it.fails(
    "S3-41-A4 sets every VITE source key in each webServer entry",
    () => {
      const config = fs.readFileSync(
        path.join(process.cwd(), "playwright.config.ts"),
        "utf8",
      );
      const envBlocks = [...config.matchAll(/env:\s*\{([\s\S]*?)\n\s*\}/g)].map(
        (match) => match[1],
      );
      const sourceKeys = Object.keys(envSchema.shape).filter((key) =>
        key.endsWith("_SOURCE"),
      );
      expect(envBlocks.length).toBeGreaterThan(0);
      for (const block of envBlocks) {
        for (const key of sourceKeys)
          expect(block, `${key} missing`).toContain(`${key}:`);
      }
    },
  );
});
