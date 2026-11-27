import { describe, expect, it } from "vitest";

import { ApiContractError, ApiError } from "@/shared/lib/api/errors";

import { classifySignInFailure } from "../lib/sign-in-failure";

function apiError(status: number) {
  return new ApiError("failure", {
    status,
    url: "http://localhost:3001/api/v1/auth/login",
    body: { detail: "internal detail" },
  });
}

describe("classifySignInFailure", () => {
  it("treats a 401 as wrong credentials", () => {
    expect(classifySignInFailure(apiError(401))).toBe("credentials");
  });

  it("treats a 429 as too many attempts", () => {
    expect(classifySignInFailure(apiError(429))).toBe("throttled");
  });

  it.each([
    ["a 400", apiError(400)],
    ["a 500", apiError(500)],
    ["a 503", apiError(503)],
    [
      "a response outside the contract",
      new ApiContractError("contract", {
        status: 200,
        url: "http://localhost:3001/api/v1/auth/login",
        body: "<html></html>",
        issues: [],
      }),
    ],
    ["a network failure", new TypeError("Failed to fetch")],
    ["a timeout", new DOMException("timed out", "TimeoutError")],
  ])("treats %s as the service being unavailable", (_case, error) => {
    expect(classifySignInFailure(error)).toBe("unavailable");
  });
});
