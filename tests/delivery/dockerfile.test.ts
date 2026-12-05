import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { envSchema } from "@/shared/lib/env/schema";

/** Vitest resolves its root to the repository root. */
const dockerfile = fs.readFileSync(
  path.join(process.cwd(), "Dockerfile"),
  "utf8",
);

/** The lines of the `builder` stage, from its FROM line to the next FROM. */
function builderStage(source: string): string[] {
  const lines = source.split(/\r?\n/).map((line) => line.trim());
  const start = lines.findIndex((line) =>
    /^FROM\s.+\sAS\s+builder$/i.test(line),
  );
  if (start === -1) return [];
  const end = lines.findIndex(
    (line, index) => index > start && /^FROM\s/i.test(line),
  );
  return lines.slice(start, end === -1 ? undefined : end);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Railway passes service variables to a Dockerfile build only through ARG, and
// Vite inlines every VITE_* value at build time. Each default must match the
// schema: an empty value would fail validation and leave the portal blank.
describe("portal image delivery", () => {
  it("declares a build arg with the schema default for every public variable", () => {
    const stage = builderStage(dockerfile);
    const build = stage.findIndex((line) => line.includes("pnpm build"));

    expect(build, "pnpm build in the builder stage").toBeGreaterThan(-1);
    for (const [name, value] of Object.entries(envSchema.parse({}))) {
      const declaration = new RegExp(
        `^ARG ${name}=("?)${escapeRegExp(String(value))}\\1$`,
      );
      const line = stage.findIndex((candidate) => declaration.test(candidate));

      expect(line, `ARG ${name}=${value}`).toBeGreaterThan(-1);
      expect(line, `ARG ${name} before pnpm build`).toBeLessThan(build);
    }
  });

  it("passes every public variable on through one well-formed ENV instruction", () => {
    const stage = builderStage(dockerfile);
    const start = stage.findIndex((line) => line.startsWith("ENV "));
    expect(start, "ENV in the builder stage").toBeGreaterThan(-1);

    // The instruction runs until the first line without a trailing backslash.
    const lines: string[] = [];
    for (let index = start; index < stage.length; index += 1) {
      lines.push(stage[index]);
      if (!stage[index].endsWith("\\")) break;
    }
    const assignments = lines
      .map((line) => line.replace(/\\$/, "").trim())
      .join(" ")
      .replace(/^ENV\s+/, "")
      .split(/\s+/);

    expect(assignments).toEqual(
      Object.keys(envSchema.parse({})).map((name) => `${name}=$${name}`),
    );
  });
});
