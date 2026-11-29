const sessionTokenKey = "distrilux-session-token";

/**
 * The tab could not keep the session token: the browser blocks site data
 * (Chrome throws a `SecurityError` on `window.sessionStorage`) or storage is
 * full. The token itself never goes into this error.
 */
export class SessionStorageUnavailableError extends Error {
  constructor(options?: { cause?: unknown }) {
    super("The browser did not let this tab keep the session token.", options);
    this.name = "SessionStorageUnavailableError";
  }
}

export function readSessionToken(): string | null {
  try {
    return sessionStorage.getItem(sessionTokenKey);
  } catch {
    return null;
  }
}

export function writeSessionToken(token: string): void {
  try {
    sessionStorage.setItem(sessionTokenKey, token);
  } catch (error) {
    throw new SessionStorageUnavailableError({ cause: error });
  }
}

export function clearSessionToken(): void {
  try {
    sessionStorage.removeItem(sessionTokenKey);
  } catch {
    // Nothing was kept when the browser blocks storage, so nothing is left.
  }
}

export function sessionAuthHeaders(): Record<string, string> {
  const token = readSessionToken();

  return token ? { Authorization: `Bearer ${token}` } : {};
}
