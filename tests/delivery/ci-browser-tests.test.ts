// @vitest-environment node
import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

/** Vitest resolves its root to the repository root. */
const workflow = fs.readFileSync(
  path.join(process.cwd(), ".github/workflows/ci.yml"),
  "utf8",
);
const e2eJob = workflow.slice(workflow.indexOf("\n  e2e:"));

describe("browser tests in CI", () => {
  it("runs as its own job", () => {
    expect(workflow).toContain("\n  e2e:");
    expect(e2eJob).toContain("run: pnpm test:e2e --workers=1");
  });

  it("installs only Chromium and caches it by Playwright version", () => {
    expect(e2eJob).toContain("playwright install --with-deps chromium");
    expect(e2eJob).toContain("path: ~/.cache/ms-playwright");
    expect(e2eJob).toMatch(
      /key: playwright-\$\{\{ runner\.os \}\}-\$\{\{ steps\.playwright\.outputs\.version \}\}-chromium/,
    );
    expect(e2eJob).not.toMatch(/install(?: --with-deps)? (?:firefox|webkit)/);
  });

  it("keeps the report only when a run fails", () => {
    const upload = e2eJob.slice(e2eJob.indexOf("Upload the report"));
    expect(upload).toMatch(/^\s*if: failure\(\)$/m);
    expect(upload).toContain("playwright-report/");
  });

  it("uses no secret", () => {
    expect(workflow).not.toContain("secrets.");
  });
});
