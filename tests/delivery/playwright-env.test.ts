// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { envSchema } from "@/shared/lib/env/schema";

describe("Playwright webServer environment", () => {
  it("sets every VITE source key in each webServer environment", () => {
    const config = fs.readFileSync(
      path.join(process.cwd(), "playwright.config.ts"),
      "utf8",
    );
    const sharedEnv =
      config.match(/const browserEnv = \{([\s\S]*?)\n\};/)?.[1] ?? "";
    const sourceKeys = Object.keys(envSchema.shape).filter((key) =>
      key.endsWith("_SOURCE"),
    );
    const webServers =
      config.match(/webServer: \[([\s\S]*?)\n\s{2}\],/)?.[1] ?? "";
    const serverEnvironments = [
      ...webServers.matchAll(/\benv:\s*(browserEnv|\{[\s\S]*?\n\s{6}\})/g),
    ].map((match) => match[1]);

    expect(serverEnvironments).toHaveLength(2);
    for (const key of sourceKeys)
      expect(sharedEnv, `${key} missing`).toContain(`${key}:`);
    for (const environment of serverEnvironments)
      expect(environment).toMatch(/browserEnv|\bVITE_/);
    expect(serverEnvironments[1]).toContain("...browserEnv");
    expect(serverEnvironments[1]).toContain('VITE_ORDERS_SOURCE: "api"');
    expect(serverEnvironments[1]).toContain(
      'VITE_CUSTOMER_LOOKUP_SOURCE: "api"',
    );
  });
});
