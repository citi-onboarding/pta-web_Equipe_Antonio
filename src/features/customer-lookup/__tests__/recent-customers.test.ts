import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { ApiContractError, ApiError } from "@/shared/lib/api/errors";
import { createQueryClient } from "@/shared/lib/query/create-query-client";
import { server } from "@/shared/testing/msw/server";

import {
  createApiCustomerLookupSource,
  createExampleCustomerLookupSource,
} from "../api/customer-lookup-source";
import { getRecentCustomers } from "../api/get-recent-customers";
import { customerRecentQueryOptions } from "../queries/customer-lookup-queries";
import {
  customerRecentResultSchema,
  customerRecordSchema,
  customerSearchResultSchema,
} from "../types/customer-lookup";
import {
  customerListItemFixture,
  customerRecordFixture,
  customerSummaryFixture,
} from "./customer-fixtures";

const origin = "http://localhost:3001";
const path = "api/v1/customers/recent";
const url = `${origin}/${path}`;
const customer = { ...customerListItemFixture(), hasOverdue: true };
const result = { customers: [customer] };

function apiClient() {
  return createApiClient({
    baseUrl: origin,
    getAuthHeaders: () => ({ Authorization: "Bearer recent-session-token" }),
  });
}

describe("recent customer contract", () => {
  it.each([
    ["missing", customerSummaryFixture()],
    ["non-boolean", { ...customer, hasOverdue: "true" }],
  ])("rejects list items with a %s overdue flag", (_, invalidItem) => {
    const body = { customers: [customer, invalidItem] };
    expect(customerSearchResultSchema.safeParse(body).success).toBe(false);
    expect(customerRecentResultSchema.safeParse(body).success).toBe(false);
  });

  it("accepts up to five list items and keeps the record contract independent", () => {
    const customers = Array.from({ length: 6 }, (_, index) => ({
      ...customer,
      code: `C${index}`,
    }));
    const valid = { customers: customers.slice(0, 5) };
    expect(customerRecentResultSchema.parse(valid)).toEqual(valid);
    expect(customerRecentResultSchema.safeParse({ customers }).success).toBe(
      false,
    );
    const record = customerRecordFixture();
    expect(customerRecordSchema.parse(record)).toEqual(record);
  });
});

describe("recent customer reads", () => {
  it("passes the schema and caller signal through the relative GET endpoint", async () => {
    const received: {
      url: string;
      method: string;
      authorization: string | null;
    }[] = [];
    server.use(
      http.get(url, ({ request }) => {
        received.push({
          url: request.url,
          method: request.method,
          authorization: request.headers.get("authorization"),
        });
        return HttpResponse.json(result);
      }),
    );
    const client = apiClient();
    const request = vi.spyOn(client, "request");
    const signal = new AbortController().signal;
    await expect(getRecentCustomers(client, signal)).resolves.toEqual(result);
    expect(request).toHaveBeenCalledWith(path, {
      schema: customerRecentResultSchema,
      signal,
    });
    expect(received).toEqual([
      { url, method: "GET", authorization: "Bearer recent-session-token" },
    ]);
  });

  it("keys recent reads by source kind", () => {
    const api = createApiCustomerLookupSource(apiClient());
    const example = createExampleCustomerLookupSource("MANAGER");
    expect(customerRecentQueryOptions(api).queryKey).toEqual([
      "customer-lookup",
      "api",
      "recent",
    ]);
    expect(customerRecentQueryOptions(example).queryKey).toEqual([
      "customer-lookup",
      "example",
      "recent",
    ]);
  });

  it.each([401, 403, 404, "contract"] as const)(
    "does not retry a %s recent read failure",
    async (failure) => {
      let requests = 0;
      server.use(
        http.get(url, () => {
          requests += 1;
          return failure === "contract"
            ? HttpResponse.json({ customers: [customerSummaryFixture()] })
            : HttpResponse.json({}, { status: failure });
        }),
      );
      const client = createQueryClient();
      client.setDefaultOptions({
        queries: { ...client.getDefaultOptions().queries, retryDelay: 0 },
      });
      try {
        const source = createApiCustomerLookupSource(apiClient());
        await expect(
          client.fetchQuery(customerRecentQueryOptions(source)),
        ).rejects.toBeInstanceOf(
          failure === "contract" ? ApiContractError : ApiError,
        );
        expect(requests).toBe(1);
      } finally {
        client.clear();
      }
    },
  );

  const sellerCodes = [
    "EX-C-9001",
    "EX-C-9002",
    "EX-C-9003",
    "EX-C-9004",
    "EX-C-9005",
  ];
  const fullPortfolioCodes = ["EX-C-9999", ...sellerCodes.slice(0, 4)];
  it.each([
    ["SELLER", sellerCodes],
    ["MANAGER", fullPortfolioCodes],
    ["FINANCE", fullPortfolioCodes],
  ] as const)(
    "returns fixed and flagged examples for %s without HTTP",
    async (role, expectedCodes) => {
      const requests: string[] = [];
      const capture = ({ request }: { request: Request }) =>
        requests.push(request.url);
      server.events.on("request:start", capture);
      try {
        const source = createExampleCustomerLookupSource(role);
        const recent = await source.getRecentCustomers();
        expect(recent.customers.map(({ code }) => code)).toEqual(expectedCodes);
        expect(
          recent.customers.find(({ code }) => code === "EX-C-9001"),
        ).toMatchObject({
          hasOverdue: true,
        });
        if (role === "SELLER") {
          expect(new Set(recent.customers.map(({ seller }) => seller))).toEqual(
            new Set(["Marina Teixeira"]),
          );
        }
        await expect(source.searchCustomers("pitanga")).resolves.toMatchObject({
          customers: [{ code: "EX-C-9001", hasOverdue: true }],
        });
        expect(requests).toEqual([]);
      } finally {
        server.events.removeListener("request:start", capture);
      }
    },
  );
});
