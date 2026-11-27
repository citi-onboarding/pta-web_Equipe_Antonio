import { afterEach, describe, expect, it } from "vitest";

import {
  clearSessionToken,
  readSessionToken,
  sessionAuthHeaders,
  writeSessionToken,
} from "./session-token";

afterEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});

describe("session token", () => {
  it("reads nothing when the tab holds no token", () => {
    expect(readSessionToken()).toBeNull();
  });

  it("keeps a written token in the tab's session storage only", () => {
    writeSessionToken("token-a");

    expect(readSessionToken()).toBe("token-a");
    expect(Object.values(sessionStorage)).toContain("token-a");
    expect(localStorage).toHaveLength(0);
  });

  it("reads nothing after the token is cleared", () => {
    writeSessionToken("token-a");
    clearSessionToken();

    expect(readSessionToken()).toBeNull();
    expect(Object.values(sessionStorage)).not.toContain("token-a");
  });
});

describe("session auth headers", () => {
  it("sends the tab's token as a Bearer authorization header", () => {
    writeSessionToken("token-a");

    expect(sessionAuthHeaders()).toEqual({ Authorization: "Bearer token-a" });
  });

  it("sends no authorization header without a token", () => {
    expect(sessionAuthHeaders()).toEqual({});
  });
});
