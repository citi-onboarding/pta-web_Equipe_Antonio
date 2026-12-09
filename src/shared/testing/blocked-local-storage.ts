import { vi } from "vitest";

/**
 * Makes every read of `window.localStorage` throw the `SecurityError` that
 * Chrome raises when the person blocks site data. Returns the restore function.
 */
export function blockLocalStorage() {
  const access = vi
    .spyOn(window, "localStorage", "get")
    .mockImplementation(() => {
      throw new DOMException(
        "Access is denied for this document.",
        "SecurityError",
      );
    });

  return () => access.mockRestore();
}
