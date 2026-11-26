import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

/** Vitest resolves its root to the repository root. */
const assets = path.join(
  process.cwd(),
  ".agents",
  "skills",
  "citi-distrilux-design",
  "assets",
);

interface JsonColorToken {
  name: string;
  value: { light: string; dark: string };
}

const tokensJson = JSON.parse(
  fs.readFileSync(path.join(assets, "tokens.json"), "utf8"),
) as { color: { tokens: JsonColorToken[] } };
const tokensCss = fs.readFileSync(path.join(assets, "tokens.css"), "utf8");

type Variables = Record<string, string>;

/** The `--name: value` pairs of every rule whose selector list `matches`. */
function variablesOf(
  source: string,
  matches: (selectors: string[]) => boolean,
): Variables {
  const variables: Variables = {};
  const withoutComments = source.replace(/\/\*[\s\S]*?\*\//g, "");

  for (const rule of withoutComments.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectors = (rule[1] ?? "").split(",").map((part) => part.trim());
    if (!matches(selectors)) continue;
    for (const declaration of (rule[2] ?? "").matchAll(
      /--([\w-]+)\s*:\s*([^;]+);/g,
    )) {
      variables[declaration[1] ?? ""] = (declaration[2] ?? "").trim();
    }
  }
  return variables;
}

/** Keeps only the variables that hold a color, dropping space, radius, shadow. */
function onlyColors(variables: Variables): Variables {
  return Object.fromEntries(
    Object.entries(variables).filter(([, value]) =>
      /^(#|rgba?\()/i.test(value),
    ),
  );
}

/**
 * Case and spacing are not part of a color: `#0A4FD6` equals `#0a4fd6`, and
 * `rgba(47, 134, 255, 0.30)` equals `rgb(47 134 255 / 0.3)`.
 */
function normalizeColor(value: string): string {
  const color = value.trim().toLowerCase();
  const functional = /^rgba?\(([^)]+)\)$/.exec(color);
  if (!functional) return color.replace(/\s+/g, "");

  const [red, green, blue, alpha = 1] = (functional[1] ?? "")
    .split(/[\s,/]+/)
    .filter(Boolean)
    .map(Number);
  return `rgba(${red},${green},${blue},${alpha})`;
}

// `:root` carries the light set and everything that ignores the theme; a theme
// block that does not redefine a variable inherits the `:root` value.
const cssLight = onlyColors(
  variablesOf(
    tokensCss,
    (selectors) =>
      selectors.includes(":root") || selectors.includes('[data-theme="light"]'),
  ),
);
const cssDark = {
  ...cssLight,
  ...onlyColors(
    variablesOf(tokensCss, (selectors) =>
      selectors.includes('[data-theme="dark"]'),
    ),
  ),
};
const cssByTheme = { light: cssLight, dark: cssDark };

describe("normalizeColor", () => {
  it("ignores letter case, spacing and the rgb function style", () => {
    expect(normalizeColor("#0A4FD6")).toBe(normalizeColor("#0a4fd6"));
    expect(normalizeColor("rgba(47, 134, 255, 0.30)")).toBe(
      normalizeColor("rgba(47,134,255,0.3)"),
    );
    expect(normalizeColor("rgb(47 134 255 / 0.3)")).toBe(
      normalizeColor("rgba(47,134,255,0.3)"),
    );
  });
});

describe("DistriLux design tokens", () => {
  it("declares every color of tokens.json in tokens.css, in both themes, with the same value", () => {
    const problems: string[] = [];

    for (const token of tokensJson.color.tokens) {
      for (const theme of ["light", "dark"] as const) {
        const actual = cssByTheme[theme][token.name];
        const expected = token.value[theme];
        if (actual === undefined) {
          problems.push(`${token.name} (${theme}): missing from tokens.css`);
        } else if (normalizeColor(actual) !== normalizeColor(expected)) {
          problems.push(
            `${token.name} (${theme}): tokens.css has ${actual}, tokens.json has ${expected}`,
          );
        }
      }
    }

    expect(problems).toEqual([]);
  });

  it("has no color variable in tokens.css that tokens.json does not declare", () => {
    const declared = new Set(
      tokensJson.color.tokens.map((token) => token.name),
    );

    const orphans = Object.keys(cssDark).filter((name) => !declared.has(name));

    expect(orphans).toEqual([]);
  });

  it("declares the tokens the references rely on", () => {
    const declared = new Set(
      tokensJson.color.tokens.map((token) => token.name),
    );
    const required = [
      "ok",
      "ok-bg",
      "warn",
      "warn-bg",
      "bad",
      "bad-bg",
      "line-forte",
      "palco",
      "citi",
    ];

    expect(required.filter((name) => !declared.has(name))).toEqual([]);
  });
});
