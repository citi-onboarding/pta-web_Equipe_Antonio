import type { z } from "zod";

type ApiErrorOptions = {
  status: number;
  url: string;
  body: unknown;
  headers?: Headers;
  cause?: unknown;
};

export class ApiError extends Error {
  readonly status: number;
  readonly url: string;
  readonly body: unknown;
  readonly headers: Headers;

  constructor(message: string, options: ApiErrorOptions) {
    super(message, { cause: options.cause });
    this.name = "ApiError";
    this.status = options.status;
    this.url = options.url;
    this.body = options.body;
    this.headers = options.headers ?? new Headers();
  }
}

type ApiContractErrorOptions = Omit<ApiErrorOptions, "body"> & {
  issues: z.core.$ZodIssue[];
};

/**
 * A successful response that does not match its schema. It keeps the Zod
 * issues for diagnosis (path, code, expected values; Zod leaves the received
 * input out unless asked) but never the response body, which can carry a
 * session token or personal data.
 */
export class ApiContractError extends Error {
  readonly status: number;
  readonly url: string;
  readonly issues: z.core.$ZodIssue[];

  constructor(message: string, options: ApiContractErrorOptions) {
    super(message, { cause: options.cause });
    this.name = "ApiContractError";
    this.status = options.status;
    this.url = options.url;
    this.issues = options.issues;
  }
}
