import { afterEach, describe, expect, it, vi } from "vitest";

import { z } from "zod";

import { ApiContractError, ApiError } from "./api/errors";
import { describeError, reportError, setErrorReporter } from "./report-error";

describe("reportError", () => {
  let restoreReporter: (() => void) | undefined;

  afterEach(() => restoreReporter?.());

  it("delegates to the configured reporter", async () => {
    const reporter = vi.fn();
    restoreReporter = setErrorReporter(reporter);
    const error = new Error("Failure");

    await reportError(error, { boundary: "app" });

    expect(reporter).toHaveBeenCalledWith(error, { boundary: "app" });
  });

  it("falls back to the console reporter after restoration", async () => {
    const reporter = vi.fn();
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    restoreReporter = setErrorReporter(reporter);
    restoreReporter();

    await reportError("failure");

    expect(consoleError).toHaveBeenCalledWith("Unhandled application error", {
      error: { name: "Unknown", message: "A non-error value was thrown." },
      context: undefined,
    });
    consoleError.mockRestore();
    restoreReporter = undefined;
  });
});

describe("the console report", () => {
  const leaked = [
    "Example Customer Ltd",
    "12.345.678/0001-90",
    "secret-session-token",
    "/api/v1/customers/EX-001",
    "R$ 1.234,56",
  ];

  function consoleReport(error: unknown) {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    try {
      void reportError(error, { boundary: "router" });
      return JSON.stringify(consoleError.mock.calls);
    } finally {
      consoleError.mockRestore();
    }
  }

  it("keeps an API error's status and problem code, and nothing from the response", () => {
    const error = new ApiError("Example Customer Ltd owes R$ 1.234,56", {
      status: 409,
      url: "http://localhost:3001/api/v1/customers/EX-001",
      body: {
        type: "https://distrilux.example/problems/credit_limit_exceeded",
        title: "Example Customer Ltd, 12.345.678/0001-90",
        detail: "R$ 1.234,56",
      },
      headers: new Headers({ Authorization: "Bearer secret-session-token" }),
    });

    expect(describeError(error)).toEqual({
      name: "ApiError",
      message: "The API answered with an error.",
      status: 409,
      code: "credit_limit_exceeded",
    });
    const report = consoleReport(error);
    for (const value of leaked) expect(report).not.toContain(value);
    expect(report).toContain('"boundary":"router"');
  });

  it("takes the code from reason before code and type", () => {
    const error = new ApiError("Failure", {
      status: 400,
      url: "http://localhost:3001/x",
      body: { reason: "not_covered", code: "other" },
    });
    expect(describeError(error).code).toBe("not_covered");
  });

  it.each([
    ["free text", { reason: "Example Customer Ltd has no credit" }],
    ["a long value", { code: "x".repeat(80) }],
    ["a number", { code: 42 }],
    ["no object", "Example Customer Ltd"],
  ])("drops a problem code that is %s", (_, body) => {
    const error = new ApiError("Failure", {
      status: 422,
      url: "http://localhost:3001/x",
      body,
    });
    expect(describeError(error)).toEqual({
      name: "ApiError",
      message: "The API answered with an error.",
      status: 422,
    });
  });

  it("keeps only the status of a contract error", () => {
    const error = new ApiContractError("Example Customer Ltd", {
      status: 200,
      url: "http://localhost:3001/api/v1/customers/EX-001",
      issues: [],
    });
    expect(describeError(error)).toEqual({
      name: "ApiContractError",
      message: "The API answered outside its contract.",
      status: 200,
    });
  });

  it("keeps only the status of a route error response", () => {
    const response = {
      status: 404,
      statusText: "Not Found",
      internal: true,
      data: "Example Customer Ltd",
    };
    expect(describeError(response)).toEqual({
      name: "RouteErrorResponse",
      message: "The route answered with an error.",
      status: 404,
    });
  });

  it("drops a validation error's message, which quotes the values", () => {
    const result = z
      .object({ name: z.number() })
      .safeParse({ name: "Example Customer Ltd" });
    expect(result.success).toBe(false);
    expect(describeError(result.error)).toEqual({
      name: "ZodError",
      message: "A value failed validation.",
    });
  });

  it("keeps the message of the portal's own plain errors", () => {
    expect(
      describeError(new Error("Order decision failed (status 500).")),
    ).toEqual({
      name: "Error",
      message: "Order decision failed (status 500).",
    });
  });

  it("drops the message of other errors, which can quote values", () => {
    let thrown: unknown;
    try {
      new URL("cnpj 12.345.678/0001-90");
    } catch (error) {
      thrown = error;
    }
    expect(describeError(thrown)).toEqual({
      name: "TypeError",
      message: "An error was thrown.",
    });
    expect(JSON.stringify(describeError(thrown))).not.toContain("12.345");
  });

  it("names a thrown value that is not an error, without the value", () => {
    const report = consoleReport("Example Customer Ltd");
    expect(report).toContain("A non-error value was thrown.");
    expect(report).not.toContain("Example Customer Ltd");
  });
});
