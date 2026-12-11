import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { ApiContractError, ApiError } from "@/shared/lib/api/errors";
import { server } from "@/shared/testing/msw/server";

import { retryOrder } from "../api/retry-order";
import { submitOrder } from "../api/submit-order";

const origin = "http://localhost:3001";
const id = "order/with space";
const encodedId = "order%2Fwith%20space";
const sent = { status: "SENT", erpOrderNumber: 70001, valuesChanged: false };

// Built per call: the client keeps the fetch that exists when it is created,
// and MSW only replaces it once the test server is listening.
function client() {
  return createApiClient({
    baseUrl: origin,
    getAuthHeaders: () => ({ Authorization: "Bearer seller-session" }),
  });
}

type Seen = {
  method: string;
  path: string;
  quote: string | null;
  body: string;
};

function answer(action: "submit" | "retry", body: object = sent) {
  const requests: Seen[] = [];
  server.use(
    http.all(`${origin}/api/v1/orders/:id/${action}`, async ({ request }) => {
      requests.push({
        method: request.method,
        path: new URL(request.url).pathname,
        quote: request.headers.get("Order-Price-Quote"),
        body: await request.text(),
      });
      return HttpResponse.json(body);
    }),
  );
  return requests;
}

describe("order submission API", () => {
  it("submits a draft with no body and no price quote", async () => {
    const requests = answer("submit");

    await expect(submitOrder(client(), id)).resolves.toEqual(sent);
    expect(requests).toEqual([
      {
        method: "POST",
        path: `/api/v1/orders/${encodedId}/submit`,
        quote: null,
        body: "",
      },
    ]);
  });

  it("confirms changed prices with the quote of the conflict", async () => {
    const requests = answer("submit");

    await submitOrder(client(), id, { priceQuote: "quote-1" });

    expect(requests).toHaveLength(1);
    expect(requests[0].quote).toBe("quote-1");
    expect(JSON.parse(requests[0].body)).toEqual({ confirmPrices: true });
  });

  it("sends the review confirmation without a price quote", async () => {
    const requests = answer("submit");

    await submitOrder(client(), id, { reviewConfirmed: true });

    expect(requests[0].quote).toBeNull();
    expect(JSON.parse(requests[0].body)).toEqual({ reviewConfirmed: true });
  });

  it("retries an order with no body and no price quote", async () => {
    const requests = answer("retry");

    await expect(retryOrder(client(), id)).resolves.toEqual(sent);
    expect(requests).toEqual([
      {
        method: "POST",
        path: `/api/v1/orders/${encodedId}/retry`,
        quote: null,
        body: "",
      },
    ]);
  });

  it.each([
    ["no order number", { status: "SENT", valuesChanged: false }],
    ["a zero order number", { ...sent, erpOrderNumber: 0 }],
    ["no valuesChanged", { status: "SENT", erpOrderNumber: 70001 }],
    ["another status", { ...sent, status: "SENDING" }],
  ])("rejects a success with %s", async (_name, body) => {
    answer("submit", body);
    answer("retry", body);

    await expect(submitOrder(client(), id)).rejects.toBeInstanceOf(
      ApiContractError,
    );
    await expect(retryOrder(client(), id)).rejects.toBeInstanceOf(
      ApiContractError,
    );
  });

  it("exposes the price quote header of a price conflict", async () => {
    server.use(
      http.post(`${origin}/api/v1/orders/:id/submit`, () =>
        HttpResponse.json(
          {
            type: "https://node-boilerplate.dev/problems/order-prices-changed",
          },
          { status: 409, headers: { "Order-Price-Quote": "quote-1" } },
        ),
      ),
    );

    const error: unknown = await submitOrder(client(), id).catch(
      (reason: unknown) => reason,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).headers?.get("Order-Price-Quote")).toBe(
      "quote-1",
    );
  });
});
