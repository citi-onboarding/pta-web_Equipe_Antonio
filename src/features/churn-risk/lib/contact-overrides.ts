import { useSyncExternalStore } from "react";

/** The portal has no endpoint to remove a contact, so unchecking is kept only in this browser. */
export const CONTACT_OVERRIDES_KEY = "distrilux:risk-contact-overrides";

export type ContactOverrides = Record<string, { contacted: false }>;

export function readContactOverrides(): ContactOverrides {
  try {
    const raw = window.localStorage.getItem(CONTACT_OVERRIDES_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      return {};
    const result: ContactOverrides = {};
    for (const [code, value] of Object.entries(parsed)) {
      if ((value as { contacted?: unknown } | null)?.contacted === false)
        result[code] = { contacted: false };
    }
    return result;
  } catch {
    return {};
  }
}

function writeContactOverrides(overrides: ContactOverrides) {
  try {
    window.localStorage.setItem(
      CONTACT_OVERRIDES_KEY,
      JSON.stringify(overrides),
    );
  } catch {
    // Storage may be unavailable; the override then lasts only for this screen.
  }
}

/** Small external store: every consumer re-renders when an override changes. */
let snapshot: ContactOverrides | null = null;
const listeners = new Set<() => void>();

function getSnapshot(): ContactOverrides {
  snapshot ??= readContactOverrides();
  return snapshot;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function setOverrides(next: ContactOverrides) {
  snapshot = next;
  writeContactOverrides(next);
  for (const listener of listeners) listener();
}

/** Forgets the in-memory copy so the next read goes back to storage (tests, other tabs). */
export function resetContactOverridesStore() {
  snapshot = null;
  for (const listener of listeners) listener();
}

export function unmarkContact(code: string) {
  setOverrides({ ...getSnapshot(), [code]: { contacted: false as const } });
}

export function clearContactOverride(code: string) {
  const current = getSnapshot();
  if (!(code in current)) return;
  const next = { ...current };
  delete next[code];
  setOverrides(next);
}

export function useContactOverrides() {
  const overrides = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return { overrides, unmark: unmarkContact, clear: clearContactOverride };
}
