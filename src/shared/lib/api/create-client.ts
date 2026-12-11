import { z } from "zod";

import { ApiContractError, ApiError } from "./errors";

const DEFAULT_TIMEOUT_MS = 10_000;

type QueryValue = string | number | boolean;

export type ApiClientConfig = {
  baseUrl: string;
  timeoutMs?: number;
  credentials?: RequestCredentials;
  getAuthHeaders?: () => HeadersInit | Promise<HeadersInit>;
  onUnauthorized?: (
    response: Response,
    requestAuthorization: string | null,
  ) => void | Promise<void>;
  fetch?: typeof globalThis.fetch;
};

export type RequestOptions<TSchema extends z.ZodType> = Omit<
  RequestInit,
  "body" | "credentials" | "signal"
> & {
  schema: TSchema;
  body?: unknown;
  params?: Record<
    string,
    QueryValue | readonly QueryValue[] | null | undefined
  >;
  signal?: AbortSignal;
  timeoutMs?: number;
};

export type BlobRequestOptions = Omit<RequestOptions<z.ZodType>, "schema">;

export type ApiClient = {
  request<TSchema extends z.ZodType>(
    path: string,
    options: RequestOptions<TSchema>,
  ): Promise<z.output<TSchema>>;
  /** Downloads a file. The timeout also covers reading its body. */
  requestBlob(path: string, options?: BlobRequestOptions): Promise<Blob>;
};

function createUrl(
  baseUrl: URL,
  path: string,
  params: RequestOptions<z.ZodType>["params"],
) {
  if (!path || path.startsWith("//") || /^[a-z][a-z\d+.-]*:/i.test(path)) {
    throw new TypeError("API request paths must be relative URLs.");
  }

  const url = new URL(path.replace(/^\/+/, ""), baseUrl);

  for (const [key, rawValue] of Object.entries(params ?? {})) {
    const values = Array.isArray(rawValue) ? rawValue : [rawValue];

    for (const value of values) {
      if (value !== null && value !== undefined) {
        url.searchParams.append(key, String(value));
      }
    }
  }

  return url;
}

/** A FormData body goes as is: the browser writes its multipart Content-Type. */
function encodeBody(body: unknown) {
  if (body === undefined) {
    return { payload: undefined, isJson: false };
  }

  if (body instanceof FormData) {
    return { payload: body, isJson: false };
  }

  return { payload: JSON.stringify(body), isJson: true };
}

async function readResponseBody(response: Response): Promise<unknown> {
  const text = await response.text();

  if (!text) {
    return undefined;
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/**
 * Settles with the promise, or rejects with the reason of the signal once it
 * aborts: a body whose stream ignores the abort cannot keep the caller waiting.
 */
function untilAborted<T>(promise: Promise<T>, signal: AbortSignal) {
  return new Promise<T>((resolve, reject: (reason: unknown) => void) => {
    const onAbort = () => reject(signal.reason);
    if (signal.aborted) {
      onAbort();
      return;
    }
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(resolve, reject).finally(() => {
      signal.removeEventListener("abort", onAbort);
    });
  });
}

function errorMessage(response: Response, body: unknown): string {
  if (
    body &&
    typeof body === "object" &&
    "message" in body &&
    typeof body.message === "string"
  ) {
    return body.message;
  }

  return (
    response.statusText || `API request failed with status ${response.status}.`
  );
}

function apiError(
  url: URL,
  response: Response,
  answer: { body: unknown; unauthorizedCause: unknown },
) {
  return new ApiError(errorMessage(response, answer.body), {
    status: response.status,
    url: url.toString(),
    body: answer.body,
    headers: response.headers,
    cause: answer.unauthorizedCause,
  });
}

function createRequestSignal(
  signal: AbortSignal | undefined,
  timeoutMs: number,
) {
  const controller = new AbortController();
  const abortFromCaller = () => controller.abort(signal?.reason);
  const timeout = setTimeout(
    () =>
      controller.abort(
        new DOMException(
          `API request timed out after ${timeoutMs} milliseconds.`,
          "TimeoutError",
        ),
      ),
    timeoutMs,
  );

  if (signal?.aborted) {
    abortFromCaller();
  } else {
    signal?.addEventListener("abort", abortFromCaller, { once: true });
  }

  return {
    signal: controller.signal,
    cleanup() {
      clearTimeout(timeout);
      signal?.removeEventListener("abort", abortFromCaller);
    },
  };
}

export function createApiClient(config: ApiClientConfig): ApiClient {
  const baseUrl = new URL(
    config.baseUrl.endsWith("/") ? config.baseUrl : `${config.baseUrl}/`,
  );
  const fetchImplementation = config.fetch ?? globalThis.fetch.bind(globalThis);

  async function send(
    path: string,
    options: BlobRequestOptions,
    defaultAccept: string,
  ) {
    const {
      body,
      params,
      signal,
      timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS,
      headers: requestHeaders,
      ...requestInit
    } = options;
    const url = createUrl(baseUrl, path, params);
    const headers = new Headers(await config.getAuthHeaders?.());

    new Headers(requestHeaders).forEach((value, key) =>
      headers.set(key, value),
    );

    if (!headers.has("Accept")) {
      headers.set("Accept", defaultAccept);
    }

    const { payload, isJson } = encodeBody(body);

    if (isJson && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    const requestSignal = createRequestSignal(signal, timeoutMs);

    try {
      const response = await fetchImplementation(url, {
        ...requestInit,
        headers,
        body: payload,
        credentials: config.credentials ?? "same-origin",
        signal: requestSignal.signal,
      });

      return {
        url,
        response,
        authorization: headers.get("Authorization"),
        signal: requestSignal.signal,
        cleanup: requestSignal.cleanup,
      };
    } catch (error) {
      requestSignal.cleanup();
      throw error;
    }
  }

  /**
   * Reads the body and runs the unauthorized hook. With a `request`, its
   * timer covers the body and stops before the hook.
   */
  async function readAnswer(
    response: Response,
    request: {
      authorization: string | null;
      signal: AbortSignal;
      cleanup: () => void;
    },
  ) {
    const unauthorizedResponse =
      response.status === 401 ? response.clone() : null;
    let body: unknown;
    let unauthorizedCause: unknown;
    const runUnauthorizedHook = async () => {
      if (!unauthorizedResponse || !config.onUnauthorized) return;
      try {
        await config.onUnauthorized(
          unauthorizedResponse,
          request.authorization,
        );
      } catch (error) {
        unauthorizedCause = error;
      }
    };

    try {
      body = await untilAborted(readResponseBody(response), request.signal);
    } catch (error) {
      // A 401 ends the session even when its body never arrives.
      request.cleanup();
      await runUnauthorizedHook();
      throw error;
    } finally {
      request.cleanup();
    }

    await runUnauthorizedHook();

    return { body, unauthorizedCause };
  }

  return {
    async request<TSchema extends z.ZodType>(
      path: string,
      options: RequestOptions<TSchema>,
    ): Promise<z.output<TSchema>> {
      const { schema, ...sendOptions } = options;
      const { url, response, authorization, signal, cleanup } = await send(
        path,
        sendOptions,
        "application/json",
      );
      // The timer stays armed until the body arrives: an answer can stall.
      const answer = await readAnswer(response, {
        authorization,
        signal,
        cleanup,
      });

      if (!response.ok) {
        throw apiError(url, response, answer);
      }

      const parsedBody = schema.safeParse(answer.body);

      if (!parsedBody.success) {
        throw new ApiContractError("API response did not match its contract.", {
          status: response.status,
          url: url.toString(),
          issues: parsedBody.error.issues,
        });
      }

      return parsedBody.data;
    },

    async requestBlob(
      path: string,
      options: BlobRequestOptions = {},
    ): Promise<Blob> {
      const { url, response, authorization, signal, cleanup } = await send(
        path,
        options,
        "*/*",
      );

      // The timer stays armed until the body arrives: a file can stall. A
      // refusal is read like any answer, so a 401 ends the session outside
      // the timer, even when its body never arrives.
      if (!response.ok) {
        throw apiError(
          url,
          response,
          await readAnswer(response, { authorization, signal, cleanup }),
        );
      }

      try {
        return await untilAborted(response.blob(), signal);
      } finally {
        cleanup();
      }
    },
  };
}
