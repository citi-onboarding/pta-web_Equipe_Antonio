import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { blockSessionStorage } from "@/shared/testing/blocked-session-storage";

import {
  clearSessionToken,
  readSessionToken,
  SessionStorageUnavailableError,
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

describe("session token when the browser blocks site data", () => {
  let restoreSessionStorage: () => void = () => undefined;

  beforeEach(() => {
    restoreSessionStorage = blockSessionStorage();
  });
  afterEach(() => restoreSessionStorage());

  it("reads no token and sends no authorization header", () => {
    expect(readSessionToken()).toBeNull();
    expect(sessionAuthHeaders()).toEqual({});
  });

  it("clears without throwing", () => {
    expect(() => clearSessionToken()).not.toThrow();
  });

  it("reports a write it cannot keep with its own error", () => {
    let failure: unknown;
    try {
      writeSessionToken("token-a");
    } catch (error) {
      failure = error;
    }

    expect(failure).toBeInstanceOf(SessionStorageUnavailableError);
  });
});
