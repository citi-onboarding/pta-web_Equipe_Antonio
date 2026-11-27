const sessionTokenKey = "distrilux-session-token";

export function readSessionToken(): string | null {
  return sessionStorage.getItem(sessionTokenKey);
}

export function writeSessionToken(token: string): void {
  sessionStorage.setItem(sessionTokenKey, token);
}

export function clearSessionToken(): void {
  sessionStorage.removeItem(sessionTokenKey);
}

export function sessionAuthHeaders(): Record<string, string> {
  const token = readSessionToken();

  return token ? { Authorization: `Bearer ${token}` } : {};
}
