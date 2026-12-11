/** Older builds kept unchecked contacts only in this browser; the server now keeps them. */
const LEGACY_CONTACT_OVERRIDES_KEY = "distrilux:risk-contact-overrides";

export function forgetLegacyContactOverrides() {
  try {
    window.localStorage.removeItem(LEGACY_CONTACT_OVERRIDES_KEY);
  } catch {
    // Storage may be unavailable; then there is nothing to forget.
  }
}
