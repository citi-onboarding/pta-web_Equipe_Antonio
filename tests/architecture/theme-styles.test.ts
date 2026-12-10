// @vitest-environment node
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

const css = readFileSync("src/shared/styles/globals.css", "utf8").replace(
  /\/\*[\s\S]*?\*\//g,
  "",
);

function declarations(start: string) {
  const from = css.indexOf(start);
  expect(from, start).toBeGreaterThanOrEqual(0);
  const body = css.slice(
    css.indexOf("{", from) + 1,
    css.indexOf("}", css.indexOf("{", from)),
  );
  return body
    .split(";")
    .map((line) => line.trim().replace(/\s+/g, " "))
    .filter(Boolean);
}

describe("theme styles", () => {
  const light = declarations(":root {");
  const system = declarations(':root:not([data-theme="light"]) {');
  const chosen = declarations('\n[data-theme="dark"] {');

  it("gives the chosen dark theme the same values as the system's", () => {
    expect(chosen).toEqual(system);
    expect(chosen).toContain("color-scheme: dark");
  });

  it("gives every dark value a light counterpart", () => {
    const name = (line: string) => line.split(":")[0];
    // Declared after color-scheme, the last themed value.
    const themed = light.slice(0, light.indexOf("color-scheme: light") + 1);

    expect(themed.map(name)).toEqual(system.map(name));
  });

  it("paints the presentation classes only with theme tokens", () => {
    // Literal colors and shadows belong to the token blocks, so each theme
    // can set its own; a class reads them through var().
    const layer = css.slice(css.indexOf("@layer components {"));

    expect(layer.match(/#[\da-f]{3,8}\b|\b(?:rgba?|hsla?)\s*\(/gi)).toBeNull();
  });

  it("keeps the presentation classes below the utilities", () => {
    const layer = css.slice(css.indexOf("@layer components {"));
    const before = css.slice(0, css.indexOf("@layer components {"));

    expect(css).toContain("@layer components {");
    expect(before).not.toMatch(/\.(ui|portal)-/);
    for (const name of [
      ".ui-interactive",
      ".ui-pending-indicator",
      ".ui-loading-status",
      ".ui-list-item",
      ".portal-enter",
    ]) {
      expect(layer).toContain(name);
    }
  });
});
