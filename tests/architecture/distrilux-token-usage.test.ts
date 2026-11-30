import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const repositoryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const sourceRoot = path.join(repositoryRoot, "src");
const approvedExceptions = [
  "src/shared/styles/globals.css",
  "src/shared/assets/brand/",
];
const tailwindPaletteUtility =
  /(?:^|[\s"'`])(?:[\w-+:]*:)*(?:bg|text|border|ring|fill|stroke|outline|divide|from|via|to|decoration|placeholder)-(?:(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:\d{2,3}|\[))/gi;
const literalColor =
  /#[\da-f]{3,8}\b|\b(?:rgba?|hsla?)\s*\(|\b(?:oklch|oklab)\s*\(|\bcolor\s*\(\s*(?:srgb|srgb-linear|display-p3|a98-rgb|prophoto-rgb|rec2020|xyz(?:-d50|-d65)?)(?=\s)/gi;

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const absolutePath = path.join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(absolutePath);
    if (!/\.[jt]sx?$|\.css$/.test(entry.name)) return [];
    if (/\.(?:test|spec)\.[jt]sx?$/.test(entry.name)) return [];

    const relativePath = path.relative(repositoryRoot, absolutePath);
    return approvedExceptions.some((exception) =>
      exception.endsWith("/")
        ? relativePath.startsWith(exception)
        : relativePath === exception,
    )
      ? []
      : [absolutePath];
  });
}

function findTokenViolations(source: string): string[] {
  return [
    ...[...source.matchAll(tailwindPaletteUtility)].map((match) => match[0]),
    ...[...source.matchAll(literalColor)].map((match) => match[0]),
  ];
}

describe("DistriLux token usage guard", () => {
  it.each([
    ['className="bg-blue-700"', "bg-blue-700"],
    ['className="dark:hover:text-zinc-200"', "dark:hover:text-zinc-200"],
    ['style={{ color: "#123abc" }}', "#123abc"],
    ['style={{ color: "rgb(1, 2, 3)" }}', "rgb("],
    ['style={{ color: "hsl(1 2% 3%)" }}', "hsl("],
  ])("recognizes %s as an unapproved color", (source, expected) => {
    expect(
      findTokenViolations(source).some((value) => value.includes(expected)),
    ).toBe(true);
  });

  it("allows spacing utilities and semantic DistriLux utilities", () => {
    expect(
      findTokenViolations(
        'className="mt-4 bg-surface text-ink border-line-forte"',
      ),
    ).toEqual([]);
  });

  it("scans all production source outside the token definitions and brand assets", () => {
    const files = sourceFiles(sourceRoot);
    const violations = files.flatMap((file) =>
      findTokenViolations(readFileSync(file, "utf8")).map((value) => ({
        file: path.relative(repositoryRoot, file),
        value,
      })),
    );

    expect(violations).toEqual([]);
  });
});
