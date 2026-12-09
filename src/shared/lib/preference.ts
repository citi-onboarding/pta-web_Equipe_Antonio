/** The only keys the portal may keep in local storage (ADR-0012). */
export type PreferenceKey = "distrilux.menu" | "distrilux.theme";

/** The stored value, or null when there is none, it is unknown, or storage is blocked. */
export function readPreference<Value extends string>(
  key: PreferenceKey,
  values: readonly Value[],
): Value | null {
  try {
    const stored = localStorage.getItem(key);
    return values.find((value) => value === stored) ?? null;
  } catch {
    return null;
  }
}

/** Stores the value, or forgets it when null. Blocked storage is not an error. */
export function writePreference(key: PreferenceKey, value: string | null) {
  try {
    if (value === null) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, value);
    }
  } catch {
    // The preference still applies to the open page.
  }
}
