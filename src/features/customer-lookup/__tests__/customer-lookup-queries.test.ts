import { CancelledError, QueryObserver } from "@tanstack/react-query";
import { waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { ApiContractError, ApiError } from "@/shared/lib/api/errors";
import { createQueryClient } from "@/shared/lib/query/create-query-client";

import { server } from "@/shared/testing/msw/server";
import {
  createApiCustomerLookupSource,
  createExampleCustomerLookupSource,
} from "../api/customer-lookup-source";
import {
  customerRecordQueryOptions,
  customerSearchQueryOptions,
} from "../queries/customer-lookup-queries";
import {
  customerRecordFixture,
  customerListItemFixture,
} from "./customer-fixtures";

const apiOrigin = "http://localhost:3001";
const searchUrl = `${apiOrigin}/api/v1/customers`;
const recordUrl = `${searchUrl}/:code`;
const clients: ReturnType<typeof createQueryClient>[] = [];

function queryClient() {
  const client = createQueryClient();
  client.setDefaultOptions({
    queries: { ...client.getDefaultOptions().queries, retryDelay: 0 },
  });
  clients.push(client);
  return client;
}

function apiSource() {
  return createApiCustomerLookupSource(
    createApiClient({
      baseUrl: apiOrigin,
      getAuthHeaders: () => ({ Authorization: "Bearer query-session-token" }),
    }),
  );
}

function serveCustomers() {
  const requests: string[] = [];
  server.use(
    http.get(searchUrl, ({ request }) => {
      requests.push(request.url);
      return HttpResponse.json({ customers: [customerListItemFixture()] });
    }),
    http.get(recordUrl, ({ request, params }) => {
      requests.push(request.url);
      return HttpResponse.json({
        ...customerRecordFixture(),
        code: params.code,
      });
    }),
  );
  return requests;
}

function deferred() {
  let release: () => void = () => undefined;
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { promise, release: () => release() };
}

afterEach(() => {
  clients.splice(0).forEach((client) => client.clear());
});

describe("customer query identity and freshness", () => {
  it("includes source kind and trimmed search or exact code in each key", () => {
    const api = apiSource();
    const example = createExampleCustomerLookupSource("MANAGER");
    expect(customerSearchQueryOptions(api, "  pitanga  ").queryKey).toEqual([
      "customer-lookup",
      "api",
      "search",
      "pitanga",
    ]);
    expect(customerSearchQueryOptions(example, "pitanga").queryKey).toEqual([
      "customer-lookup",
      "example",
      "search",
      "pitanga",
    ]);
    expect(customerRecordQueryOptions(api, "C0007").queryKey).toEqual([
      "customer-lookup",
      "api",
      "record",
      "C0007",
    ]);
    expect(customerRecordQueryOptions(example, "EX-C-9001").queryKey).toEqual([
      "customer-lookup",
      "example",
      "record",
      "EX-C-9001",
    ]);
  });

  it("requests trimmed search text and reuses its fresh cached answer", async () => {
    const requests = serveCustomers();
    const client = queryClient();
    const source = apiSource();
    await expect(
      client.fetchQuery(customerSearchQueryOptions(source, "  pitanga  ")),
    ).resolves.toEqual({ customers: [customerListItemFixture()] });
    await expect(
      client.fetchQuery(customerSearchQueryOptions(source, "pitanga")),
    ).resolves.toEqual({ customers: [customerListItemFixture()] });
    expect(requests).toEqual([`${searchUrl}?search=pitanga`]);
  });

  it("reuses a fresh record but requests a different code separately", async () => {
    const requests = serveCustomers();
    const client = queryClient();
    const source = apiSource();
    await expect(
      client.fetchQuery(customerRecordQueryOptions(source, "EX-C-9001")),
    ).resolves.toHaveProperty("code", "EX-C-9001");
    await expect(
      client.fetchQuery(customerRecordQueryOptions(source, "EX-C-9001")),
    ).resolves.toHaveProperty("code", "EX-C-9001");
    expect(requests).toEqual([`${searchUrl}/EX-C-9001`]);
    await expect(
      client.fetchQuery(customerRecordQueryOptions(source, "EX-C-9002")),
    ).resolves.toHaveProperty("code", "EX-C-9002");
    expect(requests).toEqual([
      `${searchUrl}/EX-C-9001`,
      `${searchUrl}/EX-C-9002`,
    ]);
  });

  it("does not reuse an API answer for the example source", async () => {
    server.use(
      http.get(searchUrl, () =>
        HttpResponse.json({
          customers: [
            { ...customerListItemFixture(), companyName: "API fixture" },
          ],
        }),
      ),
    );
    const client = queryClient();
    await expect(
      client.fetchQuery(customerSearchQueryOptions(apiSource(), "pitanga")),
    ).resolves.toMatchObject({ customers: [{ companyName: "API fixture" }] });
    await expect(
      client.fetchQuery(
        customerSearchQueryOptions(
          createExampleCustomerLookupSource("MANAGER"),
          "pitanga",
        ),
      ),
    ).resolves.toMatchObject({
      customers: [{ companyName: "Obras Pitanga Ltda" }],
    });
  });

  it.each(["", "a", " a "])(
    "never requests short trimmed input %j when observed",
    async (text) => {
      const requests = serveCustomers();
      const observer = new QueryObserver(
        queryClient(),
        customerSearchQueryOptions(apiSource(), text),
      );
      const unsubscribe = observer.subscribe(() => undefined);
      try {
        await waitFor(() =>
          expect(observer.getCurrentResult().fetchStatus).toBe("idle"),
        );
        expect(requests).toEqual([]);
      } finally {
        unsubscribe();
        observer.destroy();
      }
    },
  );

  it("isolates a later term when the abandoned search answers late", async () => {
    const firstStarted = deferred();
    const firstAnswer = deferred();
    server.use(
      http.get(searchUrl, async ({ request }) => {
        const text = new URL(request.url).searchParams.get("search");
        if (text === "ab") {
          firstStarted.release();
          await firstAnswer.promise;
        }
        return HttpResponse.json({
          customers: [
            {
              ...customerListItemFixture(),
              code: text === "ab" ? "EX-C-9001" : "EX-C-9002",
            },
          ],
        });
      }),
    );
    const source = apiSource();
    const observer = new QueryObserver(
      queryClient(),
      customerSearchQueryOptions(source, "ab"),
    );
    const unsubscribe = observer.subscribe(() => undefined);
    try {
      await firstStarted.promise;
      observer.setOptions(customerSearchQueryOptions(source, "abc"));
      await waitFor(() =>
        expect(observer.getCurrentResult().data).toMatchObject({
          customers: [{ code: "EX-C-9002" }],
        }),
      );
      firstAnswer.release();
      await waitFor(() =>
        expect(observer.getCurrentResult().fetchStatus).toBe("idle"),
      );
      expect(observer.getCurrentResult().data).toMatchObject({
        customers: [{ code: "EX-C-9002" }],
      });
    } finally {
      firstAnswer.release();
      unsubscribe();
      observer.destroy();
    }
  });
});

describe("customer query retry policy", () => {
  it.each([400, 401, 403, 404, "contract"] as const)(
    "does not retry search failure %s",
    async (failure) => {
      let count = 0;
      server.use(
        http.get(searchUrl, () => {
          count += 1;
          return failure === "contract"
            ? HttpResponse.json({ unexpected: true })
            : HttpResponse.json({}, { status: failure });
        }),
      );
      await expect(
        queryClient().fetchQuery(
          customerSearchQueryOptions(apiSource(), "pitanga"),
        ),
      ).rejects.toBeInstanceOf(
        failure === "contract" ? ApiContractError : ApiError,
      );
      expect(count).toBe(1);
    },
  );

  it.each([400, 401, 403, 404, "contract"] as const)(
    "does not retry record failure %s",
    async (failure) => {
      let count = 0;
      server.use(
        http.get(recordUrl, () => {
          count += 1;
          return failure === "contract"
            ? HttpResponse.json({ unexpected: true })
            : HttpResponse.json({}, { status: failure });
        }),
      );
      await expect(
        queryClient().fetchQuery(
          customerRecordQueryOptions(apiSource(), "EX-C-9001"),
        ),
      ).rejects.toBeInstanceOf(
        failure === "contract" ? ApiContractError : ApiError,
      );
      expect(count).toBe(1);
    },
  );

  it.each(["search", "record"] as const)(
    "retries a %s server failure once and accepts recovery",
    async (operation) => {
      let count = 0;
      const url = operation === "search" ? searchUrl : recordUrl;
      server.use(
        http.get(url, () => {
          count += 1;
          if (count === 1) return HttpResponse.json({}, { status: 500 });
          return HttpResponse.json(
            operation === "search"
              ? { customers: [customerListItemFixture()] }
              : customerRecordFixture(),
          );
        }),
      );
      const client = queryClient();
      if (operation === "search") {
        await expect(
          client.fetchQuery(customerSearchQueryOptions(apiSource(), "pitanga")),
        ).resolves.toHaveProperty("customers");
      } else {
        await expect(
          client.fetchQuery(
            customerRecordQueryOptions(apiSource(), "EX-C-9001"),
          ),
        ).resolves.toHaveProperty("code", "EX-C-9001");
      }
      expect(count).toBe(2);
    },
  );

  it.each(["search", "record"] as const)(
    "stops after one automatic retry on a %s network failure",
    async (operation) => {
      let count = 0;
      server.use(
        http.get(operation === "search" ? searchUrl : recordUrl, () => {
          count += 1;
          return HttpResponse.error();
        }),
      );
      const client = queryClient();
      if (operation === "search") {
        await expect(
          client.fetchQuery(customerSearchQueryOptions(apiSource(), "pitanga")),
        ).rejects.toBeInstanceOf(Error);
      } else {
        await expect(
          client.fetchQuery(
            customerRecordQueryOptions(apiSource(), "EX-C-9001"),
          ),
        ).rejects.toBeInstanceOf(Error);
      }
      expect(count).toBe(2);
    },
  );
});

describe("customer query cancellation", () => {
  it.each(["search", "record"] as const)(
    "aborts the underlying %s HTTP call when the query is cancelled",
    async (operation) => {
      const started = deferred();
      const answer = deferred();
      let signal: AbortSignal | undefined;
      server.use(
        http.get(
          operation === "search" ? searchUrl : recordUrl,
          async ({ request }) => {
            signal = request.signal;
            started.release();
            await answer.promise;
            return HttpResponse.json(
              operation === "search"
                ? { customers: [customerListItemFixture()] }
                : customerRecordFixture(),
            );
          },
        ),
      );
      const client = queryClient();
      try {
        if (operation === "search") {
          const options = customerSearchQueryOptions(apiSource(), "pitanga");
          const rejected = expect(
            client.fetchQuery(options),
          ).rejects.toBeInstanceOf(CancelledError);
          await started.promise;
          await client.cancelQueries({ queryKey: options.queryKey });
          await rejected;
        } else {
          const options = customerRecordQueryOptions(apiSource(), "EX-C-9001");
          const rejected = expect(
            client.fetchQuery(options),
          ).rejects.toBeInstanceOf(CancelledError);
          await started.promise;
          await client.cancelQueries({ queryKey: options.queryKey });
          await rejected;
        }
        expect(signal?.aborted).toBe(true);
      } finally {
        answer.release();
      }
    },
  );
});
