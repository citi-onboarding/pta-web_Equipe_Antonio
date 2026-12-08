import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { blockLocalStorage } from "@/shared/testing/blocked-local-storage";

import pageHtml from "../../../index.html?raw";
import {
  applyStoredTheme,
  chooseTheme,
  currentTheme,
  subscribeToTheme,
} from "./theme";

function root() {
  return document.documentElement;
}

function browserColors() {
  return Object.fromEntries(
    [...document.querySelectorAll("meta[name='theme-color']")].map((meta) => [
      meta.getAttribute("data-scheme"),
      meta.getAttribute("media"),
    ]),
  );
}

const systemColors = {
  light: "(prefers-color-scheme: light)",
  dark: "(prefers-color-scheme: dark)",
};

beforeEach(() => {
  // The tags of the real page, so that the two files cannot disagree.
  document.head.innerHTML = (
    pageHtml.match(/<meta\s+name="theme-color"[^>]*>/g) ?? []
  ).join("");
});

afterEach(() => {
  localStorage.clear();
  root().removeAttribute("data-theme");
  document.head.innerHTML = "";
});

describe("theme", () => {
  it("follows the system when nothing was chosen", () => {
    applyStoredTheme();

    expect(currentTheme()).toBe("system");
    expect(root()).not.toHaveAttribute("data-theme");
    expect(browserColors()).toEqual(systemColors);
    expect(localStorage).toHaveLength(0);
  });

  it.each(["light", "dark"] as const)("applies %s at once", (choice) => {
    const other = choice === "light" ? "dark" : "light";

    chooseTheme(choice);

    expect(currentTheme()).toBe(choice);
    expect(root()).toHaveAttribute("data-theme", choice);
    expect(browserColors()).toEqual({ [choice]: "all", [other]: "not all" });
  });

  it.each(["light", "dark"] as const)("remembers %s", (choice) => {
    chooseTheme(choice);
    expect(localStorage.getItem("distrilux.theme")).toBe(choice);

    root().removeAttribute("data-theme");
    applyStoredTheme();

    expect(currentTheme()).toBe(choice);
    expect(browserColors()).toHaveProperty(choice, "all");
  });

  it("goes back to the system and forgets the choice", () => {
    chooseTheme("dark");
    chooseTheme("system");

    expect(currentTheme()).toBe("system");
    expect(root()).not.toHaveAttribute("data-theme");
    expect(browserColors()).toEqual(systemColors);
    expect(localStorage).toHaveLength(0);
  });

  it.each(["", "DARK", "blue", '{"theme":"dark"}', "system"])(
    "reads the stored value %j as the system's theme",
    (stored) => {
      localStorage.setItem("distrilux.theme", stored);

      applyStoredTheme();

      expect(currentTheme()).toBe("system");
      expect(root()).not.toHaveAttribute("data-theme");
    },
  );

  it("works without storage", () => {
    const restore = blockLocalStorage();

    try {
      expect(() => applyStoredTheme()).not.toThrow();
      expect(currentTheme()).toBe("system");

      expect(() => chooseTheme("dark")).not.toThrow();
      expect(currentTheme()).toBe("dark");
      expect(root()).toHaveAttribute("data-theme", "dark");

      expect(() => chooseTheme("system")).not.toThrow();
      expect(currentTheme()).toBe("system");
    } finally {
      restore();
    }
    expect(localStorage).toHaveLength(0);
  });

  it("works without the browser color tags", () => {
    document.head.innerHTML = "";

    chooseTheme("dark");

    expect(currentTheme()).toBe("dark");
  });

  it("tells subscribers about a new choice until they leave", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeToTheme(listener);

    chooseTheme("dark");
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    chooseTheme("light");
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
