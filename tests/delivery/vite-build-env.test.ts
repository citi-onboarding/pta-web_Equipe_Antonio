// @vitest-environment node
import { fileURLToPath } from "node:url";

import { resolveConfig } from "vite";
import { afterEach, describe, expect, it, vi } from "vitest";

import { envSchema } from "@/shared/lib/env/schema";

const root = fileURLToPath(new URL("../..", import.meta.url));
const configFile = fileURLToPath(
  new URL("../../vite.config.ts", import.meta.url),
);

type PublicVariable = keyof typeof envSchema.shape;

// A valid value for every public variable: the schema's own defaults, so a
// variable added to the schema is covered here too. Variables already set in
// the process win over .env files in Vite, so a local .env or the CI
// environment cannot change what these tests see.
const validValues = Object.fromEntries(
  Object.entries(envSchema.parse({})).map(([name, value]) => [
    name,
    String(value),
  ]),
) as Record<PublicVariable, string>;

function stubPublicVariables(
  overrides: Partial<Record<PublicVariable, string>> = {},
) {
  for (const [name, value] of Object.entries({
    ...validValues,
    ...overrides,
  })) {
    vi.stubEnv(name, value);
  }
}

function resolveFor(command: "build" | "serve") {
  return resolveConfig({ root, configFile, logLevel: "silent" }, command);
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("public variables in the portal build", () => {
  it("stops the build for a sync interval typed in seconds, naming the variable", async () => {
    stubPublicVariables({ VITE_ERP_SYNC_INTERVAL_MINUTES: "3600" });

    const build = resolveFor("build");

    await expect(build).rejects.toThrow("VITE_ERP_SYNC_INTERVAL_MINUTES");
    await expect(build).rejects.toThrow(
      "Use a positive whole number of minutes, up to 1440 (one day).",
    );
  }, 30_000);

  it("stops the build for an unknown sales dashboard source, naming the variable", async () => {
    stubPublicVariables({ VITE_SALES_DASHBOARD_SOURCE: "real" });

    await expect(resolveFor("build")).rejects.toThrow(
      "VITE_SALES_DASHBOARD_SOURCE",
    );
  }, 30_000);

  it("builds with a valid value for every public variable", async () => {
    stubPublicVariables();

    const config = await resolveFor("build");

    expect(config.env).toMatchObject(validValues);
  }, 30_000);

  // The dev server, the preview and the test runner keep the page-load check.
  it("leaves an invalid value to the page-load check outside the build", async () => {
    stubPublicVariables({ VITE_ERP_SYNC_INTERVAL_MINUTES: "3600" });

    const config = await resolveFor("serve");

    expect(config.env.VITE_ERP_SYNC_INTERVAL_MINUTES).toBe("3600");
  }, 30_000);
});
