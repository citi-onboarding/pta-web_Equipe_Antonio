import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

/** Vitest resolves its root to the repository root. */
function read(file: string) {
  return readFileSync(path.join(process.cwd(), file), "utf8");
}

// Zod decides whether to generate code when each object schema is created, so
// the configuration has to run before any other module of the portal.
describe("content security policy and Zod", () => {
  it("configures Zod as the first import of the entry point", () => {
    const firstImport = read("src/main.tsx")
      .split(/\r?\n/)
      .find((line) => line.startsWith("import "));

    expect(firstImport).toBe('import "@/shared/lib/configure-zod";');
  });

  it("never allows the published policy to evaluate strings", () => {
    expect(read("vercel.json")).not.toContain("unsafe-eval");
  });
});
