// @vitest-environment node
import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

/** Vitest resolves its root to the repository root. */
function read(file: string) {
  return fs.readFileSync(path.join(process.cwd(), file), "utf8");
}

const nvmrc = read(".nvmrc").trim();
const packageJson = JSON.parse(read("package.json")) as {
  engines: { node: string };
};

// Production (the image and Vercel) and CI build with one Node.js line. A
// local install on another line only warns: pnpm checks the project's own
// engines without stopping, so the pin never blocks `pnpm install`.
describe("Node.js version", () => {
  it("pins one major line in .nvmrc", () => {
    expect(nvmrc).toMatch(/^\d+$/);
  });

  it("limits the engines field to that line", () => {
    expect(packageJson.engines.node).toBe(`^${nvmrc}.12.0`);
  });

  it("builds the image on that line", () => {
    const stages = [...read("Dockerfile").matchAll(/^FROM node:(\d+)-/gm)];
    expect(stages.length).toBeGreaterThan(0);
    expect(stages.map((match) => match[1])).toEqual(stages.map(() => nvmrc));
  });

  it("makes CI read the version from .nvmrc", () => {
    const workflow = read(".github/workflows/ci.yml");
    expect(workflow).not.toMatch(/node-version:\s/);
    const files = [...workflow.matchAll(/node-version-file:\s*(\S+)/g)];
    expect(files.length).toBeGreaterThan(0);
    expect(new Set(files.map((match) => match[1]))).toEqual(
      new Set([".nvmrc"]),
    );
  });
});
