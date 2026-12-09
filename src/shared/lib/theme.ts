import { readPreference, writePreference } from "./preference";

const schemes = ["light", "dark"] as const;

export type ThemeChoice = (typeof schemes)[number] | "system";

const listeners = new Set<() => void>();

// The browser's own color comes from one tag per scheme in index.html.
function applyBrowserColor(choice: ThemeChoice) {
  for (const scheme of schemes) {
    document
      .querySelector(`meta[name="theme-color"][data-scheme="${scheme}"]`)
      ?.setAttribute(
        "media",
        choice === "system"
          ? `(prefers-color-scheme: ${scheme})`
          : choice === scheme
            ? "all"
            : "not all",
      );
  }
}

function applyTheme(choice: ThemeChoice) {
  if (choice === "system") {
    delete document.documentElement.dataset.theme;
  } else {
    document.documentElement.dataset.theme = choice;
  }
  applyBrowserColor(choice);
}

/** Runs before the first render, so that the other theme never flashes. */
export function applyStoredTheme() {
  applyTheme(readPreference("distrilux.theme", schemes) ?? "system");
}

export function currentTheme(): ThemeChoice {
  const applied = document.documentElement.dataset.theme;
  return schemes.find((scheme) => scheme === applied) ?? "system";
}

export function chooseTheme(choice: ThemeChoice) {
  writePreference("distrilux.theme", choice === "system" ? null : choice);
  applyTheme(choice);
  for (const listener of listeners) listener();
}

/** Calls the listener after every choice. Returns the function that stops it. */
export function subscribeToTheme(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
