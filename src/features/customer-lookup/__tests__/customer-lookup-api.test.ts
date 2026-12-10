import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { ApiContractError, ApiError } from "@/shared/lib/api/errors";
import { server } from "@/shared/testing/msw/server";

import { createApiCustomerLookupSource } from "../api/customer-lookup-source";
import { getCustomer } from "../api/get-customer";
import { searchCustomers } from "../api/search-customers";
import {
  customerRecordSchema,
  customerSearchResultSchema,
} from "../types/customer-lookup";
import {
  customerRecordFixture,
  customerListItemFixture,
} from "./customer-fixtures";

const apiOrigin = "http://localhost:3001";
const searchUrl = `${apiOrigin}/api/v1/customers`;
const recordUrl = `${searchUrl}/:code`;

function client() {
  return createApiClient({
    baseUrl: apiOrigin,
    getAuthHeaders: () => ({ Authorization: "Bearer customer-session-token" }),
  });
}

function serveCustomers() {
  const received: {
    url: string;
    method: string;
    authorization: string | null;
  }[] = [];
  const capture = (request: Request) => {
    received.push({
      url: request.url,
      method: request.method,
      authorization: request.headers.get("Authorization"),
    });
  };
  server.use(
    http.get(searchUrl, ({ request }) => {
      capture(request);
      return HttpResponse.json({ customers: [customerListItemFixture()] });
    }),
    http.get(recordUrl, ({ request }) => {
      capture(request);
      return HttpResponse.json(customerRecordFixture());
    }),
  );
  return received;
}

afterEach(() => vi.restoreAllMocks());

describe("customer API calls", () => {
  it("sends encoded search as a query parameter with Bearer authentication", async () => {
    const received = serveCustomers();
    const apiClient = client();
    const request = vi.spyOn(apiClient, "request");
    const signal = new AbortController().signal;

    await expect(
      searchCustomers(apiClient, "construção 12/3", signal),
    ).resolves.toEqual({ customers: [customerListItemFixture()] });
    expect(request).toHaveBeenCalledWith("api/v1/customers", {
      params: { search: "construção 12/3" },
      schema: customerSearchResultSchema,
      signal,
    });
    expect(received).toEqual([
      {
        url: `${searchUrl}?search=constru%C3%A7%C3%A3o+12%2F3`,
        method: "GET",
        authorization: "Bearer customer-session-token",
      },
    ]);
  });

  it("encodes record codes inside the relative path and forwards the signal", async () => {
    const received = serveCustomers();
    const apiClient = client();
    const request = vi.spyOn(apiClient, "request");
    const signal = new AbortController().signal;

    await expect(getCustomer(apiClient, "C 1/2", signal)).resolves.toEqual(
      customerRecordFixture(),
    );
    expect(request).toHaveBeenCalledWith("api/v1/customers/C%201%2F2", {
      schema: customerRecordSchema,
      signal,
    });
    expect(received).toEqual([
      {
        url: `${searchUrl}/C%201%2F2`,
        method: "GET",
        authorization: "Bearer customer-session-token",
      },
    ]);
  });

  it.each(["search", "record"] as const)(
    "rejects an invalid %s body without retaining or logging it",
    async (operation) => {
      const errorLog = vi.spyOn(console, "error");
      const warningLog = vi.spyOn(console, "warn");
      const infoLog = vi.spyOn(console, "log");
      const marker = "DO_NOT_LOG_CUSTOMER_BODY";
      server.use(
        http.get(searchUrl, () =>
          HttpResponse.json({ customers: [{ companyName: marker }] }),
        ),
        http.get(recordUrl, () =>
          HttpResponse.json({
            ...customerRecordFixture(),
            companyName: marker,
            newOrder: null,
          }),
        ),
      );
      const response =
        operation === "search"
          ? searchCustomers(client(), "pitanga")
          : getCustomer(client(), "EX-C-9001");
      const failure: unknown = await response.catch((error: unknown) => error);

      expect(failure).toBeInstanceOf(ApiContractError);
      expect(failure).not.toHaveProperty("body");
      expect(JSON.stringify(failure)).not.toContain(marker);
      expect(errorLog).not.toHaveBeenCalled();
      expect(warningLog).not.toHaveBeenCalled();
      expect(infoLog).not.toHaveBeenCalled();
    },
  );

  it("rejects a former-seller response that exposes credit at the API boundary", async () => {
    server.use(
      http.get(recordUrl, () =>
        HttpResponse.json({
          ...customerRecordFixture(),
          access: "FORMER_SELLER",
          titles: [],
          openCents: null,
          overdueCents: null,
          availableCents: null,
          overdueReceivables: null,
          newOrder: null,
        }),
      ),
    );
    const failure = await getCustomer(client(), "EX-C-9001").catch(
      (error: unknown) => error,
    );
    expect(failure).toBeInstanceOf(ApiContractError);
    expect(failure).not.toHaveProperty("body");
  });

  it.each([400, 401, 403, 404, 500])(
    "preserves status %i from both endpoints",
    async (status) => {
      server.use(
        http.get(searchUrl, () =>
          HttpResponse.json({ title: "Request rejected" }, { status }),
        ),
        http.get(recordUrl, () =>
          HttpResponse.json({ title: "Request rejected" }, { status }),
        ),
      );
      await Promise.all(
        [
          searchCustomers(client(), "pitanga"),
          getCustomer(client(), "EX-C-9001"),
        ].map(async (response) => {
          await expect(response).rejects.toBeInstanceOf(ApiError);
          await expect(response).rejects.toHaveProperty("status", status);
        }),
      );
    },
  );

  it.each(["search", "record"] as const)(
    "cancels a %s call when its caller signal is aborted",
    async (operation) => {
      serveCustomers();
      const controller = new AbortController();
      controller.abort();
      const response =
        operation === "search"
          ? searchCustomers(client(), "pitanga", controller.signal)
          : getCustomer(client(), "EX-C-9001", controller.signal);
      await expect(response).rejects.toMatchObject({ name: "AbortError" });
    },
  );
});

describe("API customer source", () => {
  it("delegates both reads through the injected protected client", async () => {
    const received = serveCustomers();
    const source = createApiCustomerLookupSource(client());
    const signal = new AbortController().signal;

    expect(source.kind).toBe("api");
    await expect(source.searchCustomers("pitanga", signal)).resolves.toEqual({
      customers: [customerListItemFixture()],
    });
    await expect(source.getCustomer("EX-C-9001", signal)).resolves.toEqual(
      customerRecordFixture(),
    );
    expect(received).toHaveLength(2);
    expect(
      received.every(
        (request) => request.authorization === "Bearer customer-session-token",
      ),
    ).toBe(true);
  });

  it("propagates failures without falling back to examples", async () => {
    server.use(
      http.get(searchUrl, () => HttpResponse.json({}, { status: 500 })),
      http.get(recordUrl, () => HttpResponse.json({}, { status: 500 })),
    );
    const source = createApiCustomerLookupSource(client());
    await expect(source.searchCustomers("pitanga")).rejects.toBeInstanceOf(
      ApiError,
    );
    await expect(source.getCustomer("EX-C-9001")).rejects.toBeInstanceOf(
      ApiError,
    );
  });
});

describe("customer refresh request", () => {
  const refreshUrl = `${recordUrl}/refresh`;
  const refreshed = () => ({
    ...customerRecordFixture(),
    refreshedAt: "2026-12-07T13:05:00.000Z",
  });
  const refresh = (code: string) =>
    createApiCustomerLookupSource(client()).refreshCustomer(code);

  /** Holds the answer until the test releases it. */
  function serveHeldRefresh() {
    let arrive = () => {};
    let release = () => {};
    const arrived = new Promise<void>((resolve) => (arrive = resolve));
    const released = new Promise<void>((resolve) => (release = resolve));
    server.use(
      http.post(refreshUrl, async () => {
        arrive();
        await released;
        return HttpResponse.json(refreshed());
      }),
    );
    return { arrived, release };
  }

  afterEach(() => vi.useRealTimers());

  it("posts no body to the encoded portal path with Bearer authentication", async () => {
    const received: unknown[] = [];
    server.use(
      http.post(refreshUrl, async ({ request }) => {
        received.push({
          url: request.url,
          authorization: request.headers.get("Authorization"),
          body: await request.text(),
        });
        return HttpResponse.json(refreshed());
      }),
    );

    await expect(refresh("C 1/2")).resolves.toEqual(refreshed());
    expect(received).toEqual([
      {
        url: `${searchUrl}/C%201%2F2/refresh`,
        authorization: "Bearer customer-session-token",
        body: "",
      },
    ]);
  });

  it("rejects an answer without credit figures as a contract error", async () => {
    server.use(
      http.post(refreshUrl, () =>
        HttpResponse.json({
          ...refreshed(),
          creditLimitCents: null,
          openCents: null,
          overdueCents: null,
          availableCents: null,
          overdueReceivables: null,
          newOrder: null,
        }),
      ),
    );

    await expect(refresh("EX-C-9001")).rejects.toBeInstanceOf(ApiContractError);
  });

  it("keeps the status and body of a refused refresh, sending it once", async () => {
    let requests = 0;
    const problem = { type: "about:blank", retryAfter: 60 };
    server.use(
      http.post(refreshUrl, () => {
        requests += 1;
        return HttpResponse.json(problem, { status: 429 });
      }),
    );

    await expect(refresh("EX-C-9001")).rejects.toMatchObject({
      status: 429,
      body: problem,
    });
    expect(requests).toBe(1);
  });

  it("still accepts an answer that arrives after 32 seconds", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const { arrived, release } = serveHeldRefresh();
    const outcome = refresh("EX-C-9001").catch((error: unknown) => error);

    await arrived;
    await vi.advanceTimersByTimeAsync(32_000);
    release();

    await expect(outcome).resolves.toEqual(refreshed());
  });

  it("gives up at 45 seconds, not before", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const { arrived, release } = serveHeldRefresh();
    let failure: unknown;
    const outcome = refresh("EX-C-9001").catch((error: unknown) => {
      failure = error;
    });

    await arrived;
    await vi.advanceTimersByTimeAsync(44_999);
    expect(failure).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    await outcome;

    expect(failure).toMatchObject({ name: "TimeoutError" });
    release();
  });
});
