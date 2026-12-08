// @vitest-environment node
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

// Without comments, and with any run of white space read as one space.
const css = readFileSync("src/shared/styles/globals.css", "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/\s+/g, " ");

const motionQuery = "@media (prefers-reduced-motion: no-preference)";

/** The text between the braces that follow `start`, nested blocks included. */
function block(source: string, start: string) {
  const from = source.indexOf(start);
  expect(from, start).toBeGreaterThanOrEqual(0);
  const open = source.indexOf("{", from);
  let depth = 0;
  for (let index = open; index < source.length; index += 1) {
    if (source[index] === "{") depth += 1;
    if (source[index] === "}") depth -= 1;
    if (depth === 0) return source.slice(open + 1, index);
  }
  throw new Error(`Unclosed block: ${start}`);
}

/** The declarations of the first rule for `selector` inside `source`. */
function rule(source: string, selector: string) {
  return block(source, `${selector} {`)
    .split(";")
    .map((line) => line.trim())
    .filter(Boolean);
}

/** The properties that a keyframes rule changes. */
function animatedProperties(name: string) {
  const frames = block(css, `@keyframes ${name} {`);
  return [
    ...new Set(
      [...frames.matchAll(/([a-z-]+)\s*:/g)].map(([, property]) => property),
    ),
  ];
}

const motion = block(css, motionQuery);
const outsideMotion = css.replace(`${motionQuery} {${motion}}`, "");

describe("motion styles", () => {
  it("animates and transitions only when reduced motion is not requested", () => {
    expect(outsideMotion).not.toMatch(/(^|[\s;{])animation(-name)?\s*:/);
    expect(outsideMotion).not.toMatch(/(^|[\s;{])transition(-property)?\s*:/);
  });

  it("enters a screen and a list by fading in, without moving anything", () => {
    expect(rule(css, ":root")).toContain("--dur-enter: 180ms");
    expect(animatedProperties("portal-enter")).toEqual(["opacity"]);
    for (const selector of [".portal-enter", ".ui-list-item"]) {
      expect(rule(motion, selector)).toContain(
        "animation: portal-enter var(--dur-enter) ease-out",
      );
    }
  });

  it("fades the menu in as it opens, on the desktop and in the drawer", () => {
    for (const selector of [
      ".portal-sidebar-panel",
      ".ui-drawer[open], .ui-drawer[open]::backdrop",
    ]) {
      expect(rule(motion, selector)).toContain(
        "animation: portal-enter var(--dur-ui) ease-out",
      );
    }
  });

  it("brings the glow of a row in under the pointer", () => {
    expect(css.includes("@property --row-glow {"), "typed glow").toBe(true);
    expect(rule(css, ".ui-row:hover")).toContain("--row-glow: 12%");
    expect(rule(motion, ".ui-row")).toContain(
      "transition: --row-glow var(--dur-ui) ease-out",
    );
  });

  it("grows the limit bars once, from their start", () => {
    expect(animatedProperties("bar-grow")).toEqual(["transform"]);
    expect(rule(motion, ".credit-bar, .queue-bar")).toEqual([
      "transform-origin: left center",
      "animation: bar-grow calc(var(--dur-ui) * 3) ease-out",
    ]);
  });

  it("leaves no finished animation holding a layer over the content", () => {
    // A fill that outlives the animation keeps the element in its own
    // stacking context, which could hide menus and popovers under it.
    expect(motion).not.toMatch(/animation:[^;]*\b(both|forwards)\b/);
  });
});
