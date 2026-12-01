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
  /(?:^|[\s"'`])(?:[\w-+:]*:)*!?(?:bg|text|border(?:-[trblxyse])?|ring(?:-offset)?|fill|stroke|outline|divide|from|via|to|decoration|placeholder|accent|caret|shadow|inset-shadow|drop-shadow|text-shadow)-(?:(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:\d{2,3}|\[))/gi;
const literalColor =
  /#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|device-cmyk)\s*\(|\bcolor\s*\(\s*(?:srgb|srgb-linear|display-p3|a98-rgb|prophoto-rgb|rec2020|xyz(?:-d50|-d65)?)(?=\s)/gi;
const paintProperty =
  "(?:[a-z-]*color|background|border(?:-?(?:top|right|bottom|left|block|inline))?|outline|(?:box|text)-?shadow|fill|stroke)";
const quotedPaint = new RegExp(
  String.raw`\b${paintProperty}["']?\s*[:=]\s*(?:\{\s*)?(['"])(.*?)\1`,
  "gi",
);
const cssPaint = new RegExp(
  String.raw`(?:^|[;{])\s*${paintProperty}\s*:\s*([^;{}'"]+)`,
  "gi",
);
const arbitraryPaint = new RegExp(
  String.raw`(?:\b(?:bg|text|border(?:-[trblxyse])?|ring(?:-offset)?|fill|stroke|outline|divide(?:-[xy])?|from|via|to|decoration|placeholder|accent|caret|shadow)-\[(?:color:)?|\[${paintProperty}:)([^\]]+)\]`,
  "gi",
);
const allowedColorKeywords = new Set([
  "black",
  "white",
  "currentcolor",
  "transparent",
  "inherit",
  "initial",
  "revert",
  "revert-layer",
  "unset",
]);
const spacingUtility =
  /(?<![\w-])(-?(?:p|px|py|pt|pr|pb|pl|ps|pe|m|mx|my|mt|mr|mb|ml|ms|me|gap|gap-x|gap-y|space-x|space-y)-(?:\[[^\]\s]+\]|\d+(?:\.\d+)?|auto|px|full))(?![\w/-])/g;
const spacingScale = new Set(["0", "1", "2", "3", "4", "6", "8", "12", "16"]);
const approvedSpacingExceptions: Record<string, ReadonlySet<string>> = {
  // The design skill's StatusChip contract specifies these compact dimensions.
  "src/shared/ui/status-chip.tsx": new Set(["gap-1.5", "px-2.5"]),
  // The negative pixel margin overlaps the tab border; it is not layout spacing.
  "src/features/sales-dashboard/components/tabs.tsx": new Set(["-mb-px"]),
};

// Exceptions below are written with "/", also on Windows.
function repositoryPath(absolutePath: string): string {
  return path.relative(repositoryRoot, absolutePath).split(path.sep).join("/");
}

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const absolutePath = path.join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(absolutePath);
    if (!/\.[jt]sx?$|\.css$/.test(entry.name)) return [];
    if (/\.(?:test|spec)\.[jt]sx?$/.test(entry.name)) return [];

    const relativePath = repositoryPath(absolutePath);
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
    ...findNamedColors(source),
  ];
}

function findNamedColors(source: string): string[] {
  const paintValues = [
    ...Array.from(source.matchAll(quotedPaint), (match) => match[2]),
    ...Array.from(source.matchAll(cssPaint), (match) => match[1]),
    ...Array.from(source.matchAll(arbitraryPaint), (match) =>
      match[1].replaceAll("_", " "),
    ),
  ];
  const { style } = document.createElement("span");

  return paintValues.flatMap((value) =>
    (value.replace(/url\([^)]*\)/gi, "").match(/[\w-]+/g) ?? []).filter(
      (word) => {
        if (!/^[a-z][a-z-]*$/i.test(word)) return false;
        if (allowedColorKeywords.has(word.toLowerCase())) return false;
        // Use the CSS parser already available in the test environment.
        style.color = "";
        style.color = word;
        return style.color !== "";
      },
    ),
  );
}

// De-emphasised text uses ink-muted and borders use line tokens.
const boilerplateStyle =
  /(?<![\w-])(?:border-current(?:\/\d+)?|outline-current|opacity-75)(?![\w-])/g;
// The unlayered :focus-visible rule in globals.css beats any outline utility.
const deadFocusUtility = /(?<![\w-])focus(?:-visible)?:outline-[\w-]+/g;

function findSpacingViolations(source: string, relativePath = ""): string[] {
  const approvedExceptions =
    approvedSpacingExceptions[relativePath] ?? new Set();
  return [...source.matchAll(spacingUtility)]
    .map((match) => match[1])
    .filter((utility) => {
      const value = utility.slice(utility.lastIndexOf("-") + 1);
      const isAlignment = /^-?m(?:x|y|t|r|b|l|s|e)?-auto$/.test(utility);
      return (
        !spacingScale.has(value) &&
        !isAlignment &&
        !approvedExceptions.has(utility)
      );
    });
}

describe("DistriLux token usage guard", () => {
  it.each([
    ['className="bg-blue-700"', "bg-blue-700"],
    ['className="dark:hover:text-zinc-200"', "dark:hover:text-zinc-200"],
    ['className="accent-blue-500"', "accent-blue-500"],
    ['className="caret-rose-600"', "caret-rose-600"],
    ['className="shadow-red-500"', "shadow-red-500"],
    ['className="focus:ring-offset-indigo-400"', "ring-offset-indigo-400"],
    ['style={{ color: "#123abc" }}', "#123abc"],
    ['style={{ color: "rgb(1, 2, 3)" }}', "rgb("],
    ['style={{ color: "hsl(1 2% 3%)" }}', "hsl("],
    ['style={{ color: "hwb(120 20% 30%)" }}', "hwb("],
    ['style={{ color: "red" }}', "red"],
    ['style={{ "backgroundColor": "LightSeaGreen" }}', "LightSeaGreen"],
    ['style={{ border: "1px solid tomato" }}', "tomato"],
    ['<path fill="rebeccapurple" />', "rebeccapurple"],
    [".panel { border-color: navy; }", "navy"],
    ['className="hover:bg-[red]/50"', "red"],
    ['className="text-[color:goldenrod]"', "goldenrod"],
    ['className="[outline-color:coral]"', "coral"],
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

  it("allows approved color keywords, token references and color names in copy", () => {
    expect(
      findTokenViolations(`
        <p className="bg-transparent text-[var(--ink)] bg-black/50">red</p>
        <path fill="currentColor" stroke="none" />
        <span style={{ color: "var(--ink)", backgroundColor: "white" }} />
      `),
    ).toEqual([]);
  });

  it.each(["p-5", "px-10", "py-20", "gap-1.5", "px-2.5", "p-[18px]"])(
    "recognizes %s as spacing outside the approved scale",
    (utility) => {
      expect(
        findSpacingViolations(`className="${utility}"`, "src/app/example.tsx"),
      ).toContain(utility);
    },
  );

  it("allows only the approved StatusChip spacing exceptions", () => {
    expect(
      findSpacingViolations(
        'className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1"',
        "src/shared/ui/status-chip.tsx",
      ),
    ).toEqual([]);
    expect(
      findSpacingViolations('className="px-2.5"', "src/app/example.tsx"),
    ).toEqual(["px-2.5"]);
  });

  it("scans all production source outside the token definitions and brand assets", () => {
    const files = sourceFiles(sourceRoot);
    const violations = files.flatMap((file) =>
      findTokenViolations(readFileSync(file, "utf8")).map((value) => ({
        file: repositoryPath(file),
        value,
      })),
    );

    expect(violations).toEqual([]);
  });

  it.each([
    ["border-current", boilerplateStyle],
    ["border-current/20", boilerplateStyle],
    ["opacity-75", boilerplateStyle],
    ["focus-visible:outline-azul", deadFocusUtility],
    ["focus:outline-none", deadFocusUtility],
  ])("recognizes %s as a leftover class", (utility, pattern) => {
    expect(`className="${utility}"`.match(pattern)).toEqual([utility]);
  });

  it.each([
    ["boilerplate border or opacity classes", boilerplateStyle],
    ["outline classes that the global focus rule overrides", deadFocusUtility],
  ])("leaves no %s in production source", (_, pattern) => {
    const violations = sourceFiles(sourceRoot).flatMap((file) =>
      (readFileSync(file, "utf8").match(pattern) ?? []).map((value) => ({
        file: repositoryPath(file),
        value,
      })),
    );

    expect(violations).toEqual([]);
  });

  it("keeps production spacing utilities on the approved scale", () => {
    const files = sourceFiles(sourceRoot);
    const violations = files.flatMap((file) => {
      const relativePath = repositoryPath(file);
      return findSpacingViolations(
        readFileSync(file, "utf8"),
        relativePath,
      ).map((value) => ({ file: relativePath, value }));
    });

    expect(violations).toEqual([]);
  });
});
