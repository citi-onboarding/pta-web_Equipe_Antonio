import { z } from "zod";
import { describe, expect, it, vi } from "vitest";

import { createApiClient } from "./create-client";
import { ApiContractError, ApiError } from "./errors";

const userSchema = z.object({ id: z.string(), name: z.string() });

describe("createApiClient", () => {
  it("parses successful responses and query parameters", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(Response.json({ id: "1", name: "Ada" }));
    const client = createApiClient({
      baseUrl: "https://api.example.com/v1",
      fetch: fetchMock,
    });

    await expect(
      client.request("/users", {
        schema: userSchema,
        params: { active: true, tag: ["admin", "staff"], empty: null },
      }),
    ).resolves.toEqual({ id: "1", name: "Ada" });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe(
      "https://api.example.com/v1/users?active=true&tag=admin&tag=staff",
    );
    expect(init?.credentials).toBe("same-origin");
  });

  it("adds auth headers while allowing request headers to override them", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(null, { status: 204 }));
    const client = createApiClient({
      baseUrl: "https://api.example.com",
      getAuthHeaders: async () => ({ Authorization: "Bearer default" }),
      fetch: fetchMock,
    });

    await client.request("users/1", {
      method: "DELETE",
      schema: z.undefined(),
      headers: { Authorization: "Bearer override" },
    });

    const headers = new Headers(fetchMock.mock.calls[0][1]?.headers);
    expect(headers.get("Authorization")).toBe("Bearer override");
  });

  it("throws ApiError with the raw response body", async () => {
    const client = createApiClient({
      baseUrl: "https://api.example.com",
      fetch: vi
        .fn<typeof fetch>()
        .mockResolvedValue(
          Response.json(
            { message: "User not found", code: "USER_NOT_FOUND" },
            { status: 404 },
          ),
        ),
    });

    const promise = client.request("users/404", { schema: userSchema });

    await expect(promise).rejects.toMatchObject({
      name: "ApiError",
      message: "User not found",
      status: 404,
      url: "https://api.example.com/users/404",
      body: { message: "User not found", code: "USER_NOT_FOUND" },
    });
  });

  it("keeps the response headers on ApiError", async () => {
    const client = createApiClient({
      baseUrl: "https://api.example.com",
      fetch: vi
        .fn<typeof fetch>()
        .mockResolvedValue(
          Response.json(
            { type: "conflict" },
            { status: 409, headers: { "Order-Price-Quote": "quote-1" } },
          ),
        ),
    });

    const error: unknown = await client
      .request("orders/1/submit", { method: "POST", schema: z.unknown() })
      .catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).headers?.get("Order-Price-Quote")).toBe(
      "quote-1",
    );
  });

  it("gives an ApiError built without headers an empty set", () => {
    const error = new ApiError("Not found.", {
      status: 404,
      url: "https://api.example.com/users/404",
      body: undefined,
    });

    expect(error.headers).toBeInstanceOf(Headers);
    expect([...error.headers]).toEqual([]);
  });

  it("preserves non-JSON bodies and uses a status fallback message", async () => {
    const client = createApiClient({
      baseUrl: "https://api.example.com/",
      credentials: "omit",
      fetch: vi
        .fn<typeof fetch>()
        .mockResolvedValue(
          new Response("Gateway unavailable", { status: 502 }),
        ),
    });

    await expect(
      client.request("status", { schema: z.unknown() }),
    ).rejects.toMatchObject({
      message: "API request failed with status 502.",
      body: "Gateway unavailable",
    });
  });

  it("serializes JSON request bodies", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(Response.json({ id: "1", name: "Ada" }));
    const client = createApiClient({
      baseUrl: "https://api.example.com",
      fetch: fetchMock,
    });

    await client.request("users", {
      method: "POST",
      body: { name: "Ada" },
      schema: userSchema,
    });

    const init = fetchMock.mock.calls[0][1];
    expect(new Headers(init?.headers).get("Content-Type")).toBe(
      "application/json",
    );
    expect(init?.body).toBe('{"name":"Ada"}');
  });

  it("throws ApiContractError for an invalid success payload", async () => {
    const client = createApiClient({
      baseUrl: "https://api.example.com",
      fetch: vi
        .fn<typeof fetch>()
        .mockResolvedValue(Response.json({ id: 1, name: "Ada" })),
    });

    const promise = client.request("users/1", { schema: userSchema });

    await expect(promise).rejects.toBeInstanceOf(ApiContractError);
    await expect(promise).rejects.toMatchObject({ status: 200 });
  });

  it("runs the unauthorized hook without hiding the API error", async () => {
    const hookError = new Error("Refresh failed");
    const onUnauthorized = vi.fn().mockRejectedValue(hookError);
    const client = createApiClient({
      baseUrl: "https://api.example.com",
      onUnauthorized,
      fetch: vi
        .fn<typeof fetch>()
        .mockResolvedValue(
          Response.json({ message: "Unauthorized" }, { status: 401 }),
        ),
    });

    const promise = client.request("profile", { schema: userSchema });

    await expect(promise).rejects.toBeInstanceOf(ApiError);
    await expect(promise).rejects.toMatchObject({
      status: 401,
      cause: hookError,
    });
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });

  it("combines caller abort signals with the configured timeout", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          if (init?.signal?.aborted) {
            reject(init.signal.reason);
            return;
          }

          init?.signal?.addEventListener(
            "abort",
            () => reject(init.signal?.reason),
            { once: true },
          );
        }),
    );
    const client = createApiClient({
      baseUrl: "https://api.example.com",
      timeoutMs: 5,
      fetch: fetchMock,
    });

    await expect(
      client.request("slow", { schema: z.unknown() }),
    ).rejects.toHaveProperty("name", "TimeoutError");

    const controller = new AbortController();
    controller.abort(new DOMException("Cancelled", "AbortError"));
    await expect(
      client.request("cancelled", {
        schema: z.unknown(),
        signal: controller.signal,
      }),
    ).rejects.toHaveProperty("name", "AbortError");
  });

  it("keeps the timeout armed until the JSON body is read", async () => {
    // The stream ignores the abort, as a mocked or buffered body may: the
    // client itself stops waiting when the time runs out.
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(new TextEncoder().encode('{"id":'));
          },
        }),
        { headers: { "Content-Type": "application/json" } },
      ),
    );
    const client = createApiClient({
      baseUrl: "https://api.example.com",
      timeoutMs: 20,
      fetch: fetchMock,
    });

    await expect(
      client.request("users/1", { schema: userSchema }),
    ).rejects.toMatchObject({
      name: "TimeoutError",
      message: "API request timed out after 20 milliseconds.",
    });
  }, 1_000);

  it("ends the session on a 401 whose body stalls", async () => {
    const onUnauthorized = vi.fn();
    const client = createApiClient({
      baseUrl: "https://api.example.com",
      timeoutMs: 20,
      onUnauthorized,
      fetch: vi
        .fn<typeof fetch>()
        .mockResolvedValue(
          new Response(new ReadableStream<Uint8Array>(), { status: 401 }),
        ),
    });

    await expect(
      client.request("users/1", { schema: userSchema }),
    ).rejects.toHaveProperty("name", "TimeoutError");
    expect(onUnauthorized).toHaveBeenCalledOnce();
  }, 1_000);

  it("stops reading the body when the caller aborts", async () => {
    const controller = new AbortController();
    const client = createApiClient({
      baseUrl: "https://api.example.com",
      fetch: vi.fn<typeof fetch>().mockImplementation(() => {
        queueMicrotask(() =>
          controller.abort(new DOMException("Cancelled", "AbortError")),
        );
        return Promise.resolve(
          new Response(new ReadableStream<Uint8Array>(), {
            headers: { "Content-Type": "application/json" },
          }),
        );
      }),
    });

    await expect(
      client.request("users/1", {
        schema: userSchema,
        signal: controller.signal,
      }),
    ).rejects.toHaveProperty("name", "AbortError");
  }, 1_000);

  it("stops the timer once the body is read", async () => {
    vi.useFakeTimers();
    try {
      const onUnauthorized = vi.fn(
        () => new Promise<void>((resolve) => setTimeout(resolve, 50)),
      );
      const client = createApiClient({
        baseUrl: "https://api.example.com",
        timeoutMs: 20,
        onUnauthorized,
        fetch: vi
          .fn<typeof fetch>()
          .mockResolvedValue(
            Response.json({ title: "Expired" }, { status: 401 }),
          ),
      });

      const promise = client
        .request("users/1", { schema: userSchema })
        .catch((reason: unknown) => reason);
      await vi.advanceTimersByTimeAsync(100);

      await expect(promise).resolves.toMatchObject({ status: 401 });
      expect(onUnauthorized).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });

  it("preserves network errors and rejects absolute request URLs", async () => {
    const networkError = new TypeError("Network unavailable");
    const client = createApiClient({
      baseUrl: "https://api.example.com",
      fetch: vi.fn<typeof fetch>().mockRejectedValue(networkError),
    });

    await expect(client.request("users", { schema: userSchema })).rejects.toBe(
      networkError,
    );
    await expect(
      client.request("https://malicious.example/users", { schema: userSchema }),
    ).rejects.toThrow("relative URLs");
  });
});

function neverAnswers() {
  return vi.fn<typeof fetch>().mockImplementation(
    (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener(
          "abort",
          () => reject(init.signal?.reason),
          { once: true },
        );
      }),
  );
}

describe("createApiClient file upload", () => {
  it("sends a multipart body untouched and lets the browser set its type", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(Response.json({ id: "1", name: "Ada" }));
    const client = createApiClient({
      baseUrl: "https://api.example.com",
      getAuthHeaders: () => ({ Authorization: "Bearer token" }),
      fetch: fetchMock,
    });
    const body = new FormData();
    body.append("file", new Blob(["%PDF-1.4"]), "order.pdf");

    await client.request("documents", {
      method: "POST",
      body,
      schema: userSchema,
    });

    const init = fetchMock.mock.calls[0][1];
    const headers = new Headers(init?.headers);
    expect(init?.body).toBe(body);
    expect(headers.has("Content-Type")).toBe(false);
    expect(headers.get("Authorization")).toBe("Bearer token");
  });

  it("applies the timeout given for the upload request", async () => {
    const client = createApiClient({
      baseUrl: "https://api.example.com",
      timeoutMs: 60_000,
      fetch: neverAnswers(),
    });

    await expect(
      client.request("documents", {
        method: "POST",
        body: new FormData(),
        timeoutMs: 5,
        schema: userSchema,
      }),
    ).rejects.toMatchObject({
      name: "TimeoutError",
      message: "API request timed out after 5 milliseconds.",
    });
  });
});

describe("createApiClient requestBlob", () => {
  function pdfResponse() {
    return new Response("%PDF-1.4", {
      headers: { "Content-Type": "application/pdf" },
    });
  }

  it("resolves to the file and sends the auth header", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(pdfResponse());
    const client = createApiClient({
      baseUrl: "https://api.example.com",
      getAuthHeaders: () => ({ Authorization: "Bearer token" }),
      fetch: fetchMock,
    });

    const blob = await client.requestBlob("documents/1/file");

    expect(blob.type).toBe("application/pdf");
    await expect(blob.text()).resolves.toBe("%PDF-1.4");
    const [url, init] = fetchMock.mock.calls[0];
    const headers = new Headers(init?.headers);
    expect(String(url)).toBe("https://api.example.com/documents/1/file");
    expect(headers.get("Authorization")).toBe("Bearer token");
    expect(headers.get("Accept")).toBe("*/*");
    expect(headers.has("Content-Type")).toBe(false);
  });

  it("keeps the Accept header given by the caller", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(pdfResponse());
    const client = createApiClient({
      baseUrl: "https://api.example.com",
      fetch: fetchMock,
    });

    await client.requestBlob("documents/1/file", {
      headers: { Accept: "application/pdf, application/problem+json" },
    });

    expect(new Headers(fetchMock.mock.calls[0][1]?.headers).get("Accept")).toBe(
      "application/pdf, application/problem+json",
    );
  });

  it.each([
    { status: 401, unauthorizedCalls: 1 },
    { status: 404, unauthorizedCalls: 0 },
  ])(
    "throws ApiError for a $status problem answer",
    async ({ status, unauthorizedCalls }) => {
      const problem = { title: "Problem", status };
      const onUnauthorized = vi.fn();
      const client = createApiClient({
        baseUrl: "https://api.example.com",
        onUnauthorized,
        fetch: vi.fn<typeof fetch>().mockResolvedValue(
          new Response(JSON.stringify(problem), {
            status,
            headers: { "Content-Type": "application/problem+json" },
          }),
        ),
      });

      const promise = client.requestBlob("documents/1/file");

      await expect(promise).rejects.toBeInstanceOf(ApiError);
      await expect(promise).rejects.toMatchObject({ status, body: problem });
      expect(onUnauthorized).toHaveBeenCalledTimes(unauthorizedCalls);
    },
  );

  it("keeps the response headers on a refused download", async () => {
    const client = createApiClient({
      baseUrl: "https://api.example.com",
      fetch: vi
        .fn<typeof fetch>()
        .mockResolvedValue(
          Response.json({}, { status: 429, headers: { "Retry-After": "60" } }),
        ),
    });

    const error: unknown = await client
      .requestBlob("documents/1/file")
      .catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).headers?.get("Retry-After")).toBe("60");
  });

  it("rejects absolute request URLs without sending anything", async () => {
    const fetchMock = vi.fn<typeof fetch>();
    const client = createApiClient({
      baseUrl: "https://api.example.com",
      fetch: fetchMock,
    });

    await expect(
      client.requestBlob("https://malicious.example/file"),
    ).rejects.toThrow("relative URLs");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps the timeout armed until the body is read", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation((_input, init) =>
      Promise.resolve(
        new Response(
          new ReadableStream({
            start(controller) {
              init?.signal?.addEventListener(
                "abort",
                () => controller.error(init.signal?.reason),
                { once: true },
              );
            },
          }),
          { headers: { "Content-Type": "application/pdf" } },
        ),
      ),
    );
    const client = createApiClient({
      baseUrl: "https://api.example.com",
      fetch: fetchMock,
    });

    await expect(
      client.requestBlob("documents/1/file", { timeoutMs: 20 }),
    ).rejects.toHaveProperty("name", "TimeoutError");
  }, 1_000);

  it("gives up on a file whose body ignores the abort", async () => {
    const client = createApiClient({
      baseUrl: "https://api.example.com",
      fetch: vi.fn<typeof fetch>().mockResolvedValue(
        new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(new TextEncoder().encode("%PDF-"));
            },
          }),
          { headers: { "Content-Type": "application/pdf" } },
        ),
      ),
    });

    await expect(
      client.requestBlob("documents/1/file", { timeoutMs: 20 }),
    ).rejects.toMatchObject({
      name: "TimeoutError",
      message: "API request timed out after 20 milliseconds.",
    });
  }, 1_000);

  it("ends the session on a refused file whose 401 body stalls", async () => {
    const onUnauthorized = vi.fn();
    const client = createApiClient({
      baseUrl: "https://api.example.com",
      timeoutMs: 20,
      onUnauthorized,
      fetch: vi
        .fn<typeof fetch>()
        .mockResolvedValue(
          new Response(new ReadableStream<Uint8Array>(), { status: 401 }),
        ),
    });

    await expect(client.requestBlob("documents/1/file")).rejects.toHaveProperty(
      "name",
      "TimeoutError",
    );
    expect(onUnauthorized).toHaveBeenCalledOnce();
  }, 1_000);

  it("leaves a slow unauthorized hook outside the timer of a file", async () => {
    vi.useFakeTimers();
    try {
      const onUnauthorized = vi.fn(
        () => new Promise<void>((resolve) => setTimeout(resolve, 50)),
      );
      const client = createApiClient({
        baseUrl: "https://api.example.com",
        timeoutMs: 20,
        onUnauthorized,
        fetch: vi
          .fn<typeof fetch>()
          .mockResolvedValue(
            Response.json({ title: "Expired" }, { status: 401 }),
          ),
      });

      const promise = client
        .requestBlob("documents/1/file")
        .catch((reason: unknown) => reason);
      await vi.advanceTimersByTimeAsync(100);

      await expect(promise).resolves.toMatchObject({ status: 401 });
      expect(onUnauthorized).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });
});
