import { vi } from "vitest";

/**
 * Makes every read of `window.sessionStorage` throw the `SecurityError` that
 * Chrome raises when the person blocks site data. Returns the restore function.
 */
export function blockSessionStorage() {
  const access = vi
    .spyOn(window, "sessionStorage", "get")
    .mockImplementation(() => {
      throw new DOMException(
        "Access is denied for this document.",
        "SecurityError",
      );
    });

  return () => access.mockRestore();
}
