import { ApiContractError, ApiError } from "./api/errors";

export type ErrorContext = Readonly<Record<string, unknown>>;
export type ErrorReporter = (
  error: unknown,
  context?: ErrorContext,
) => void | Promise<void>;

/** What the console may show of an error: no response content at all. */
export type ErrorSummary = {
  name: string;
  message: string;
  status?: number;
  code?: string;
};

/** A problem code worth keeping: a short identifier, never free text. */
const PLAIN_CODE = /^[a-z][a-z0-9_.-]{0,62}$/i;

function problemCode(body: unknown): string | undefined {
  if (typeof body !== "object" || body === null) return undefined;
  const fields = body as Record<string, unknown>;
  for (const field of ["reason", "code", "type"]) {
    const value = fields[field];
    if (typeof value !== "string") continue;
    // A problem type is often a URI; its last segment is the code.
    const code = value.split("/").filter(Boolean).at(-1);
    if (code && PLAIN_CODE.test(code)) return code;
  }
  return undefined;
}

function isRouteErrorResponse(
  error: unknown,
): error is { status: number; statusText: string; internal: boolean } {
  return (
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    "statusText" in error &&
    "internal" in error &&
    typeof (error as { status: unknown }).status === "number"
  );
}

/**
 * Reduces an error to what may reach the console. API errors keep a fixed
 * message, the status and a plain problem code: their message, body, address
 * and headers can carry a customer's data or the session. Validation errors
 * keep only their name, because their message quotes the values. A plain
 * Error, the kind the portal raises, keeps its message; other errors keep
 * their name only.
 */
export function describeError(error: unknown): ErrorSummary {
  if (error instanceof ApiError) {
    const code = problemCode(error.body);
    return {
      name: "ApiError",
      message: "The API answered with an error.",
      status: error.status,
      ...(code ? { code } : {}),
    };
  }
  if (error instanceof ApiContractError) {
    return {
      name: "ApiContractError",
      message: "The API answered outside its contract.",
      status: error.status,
    };
  }
  if (isRouteErrorResponse(error)) {
    return {
      name: "RouteErrorResponse",
      message: "The route answered with an error.",
      status: error.status,
    };
  }
  if (error instanceof Error) {
    if (error.name === "ZodError") {
      return { name: "ZodError", message: "A value failed validation." };
    }
    // Only a plain Error is the portal's own; a browser error such as
    // `new URL(value)` can quote the value in its message.
    return error.name === "Error"
      ? { name: "Error", message: error.message }
      : { name: error.name, message: "An error was thrown." };
  }
  return { name: "Unknown", message: "A non-error value was thrown." };
}

const consoleReporter: ErrorReporter = (error, context) => {
  console.error("Unhandled application error", {
    error: describeError(error),
    context,
  });
};

let activeReporter = consoleReporter;

/**
 * Replaces the console reporter. A reporter that sends errors anywhere must
 * pass them through `describeError` first, as the console reporter does.
 */
export function setErrorReporter(reporter: ErrorReporter) {
  activeReporter = reporter;

  return () => {
    activeReporter = consoleReporter;
  };
}

export function reportError(error: unknown, context?: ErrorContext) {
  return activeReporter(error, context);
}
