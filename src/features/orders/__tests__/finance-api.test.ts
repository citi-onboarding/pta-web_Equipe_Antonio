import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";

import {
  createApiClient,
  type ApiClient,
} from "@/shared/lib/api/create-client";
import { ApiContractError, ApiError } from "@/shared/lib/api/errors";
import { server } from "@/shared/testing/msw/server";

import { approveOrder } from "../api/approve-order";
import { forwardOrder } from "../api/forward-order";
import { getFinanceQueue } from "../api/get-finance-queue";
import { rejectOrder } from "../api/reject-order";

const origin = "http://localhost:3001";
const id = "order/with space";
const encodedId = "order%2Fwith%20space";
const sent = { status: "SENT", erpOrderNumber: 70003, valuesChanged: false };
const row = {
  id: "7f0c3a52-2f1e-4d45-8d3b-6a4a9d7a1e10",
  customer: { code: "C0010", companyName: "Elétrica Suape" },
  seller: "Patrícia Lins",
  totalCents: 2_680_000,
  availableCents: 2_500_000,
  exceedsCents: 180_000,
  creditLimitCents: 10_000_000,
  exceedsBasisPoints: 180,
  withinApprovalCeiling: true,
  justification: "Cliente paga os títulos na sexta",
  forwardedAt: "2026-12-06T10:00:00.000Z",
};

// Built per call: the client keeps the fetch that exists when it is created.
function client() {
  return createApiClient({
    baseUrl: origin,
    getAuthHeaders: () => ({ Authorization: "Bearer finance-session" }),
  });
}

type Seen = { method: string; path: string; auth: string | null; body: string };

function answer(
  method: "get" | "post",
  route: string,
  body: object,
  status = 200,
) {
  const requests: Seen[] = [];
  server.use(
    http[method](`${origin}${route}`, async ({ request }) => {
      requests.push({
        method: request.method,
        path: new URL(request.url).pathname,
        auth: request.headers.get("Authorization"),
        body: await request.text(),
      });
      return HttpResponse.json(body, { status });
    }),
  );
  return requests;
}

describe("forward order API", () => {
  it("posts exactly the justification", async () => {
    const requests = answer("post", "/api/v1/orders/:id/forward", {
      status: "AWAITING_FINANCE",
    });

    await expect(
      forwardOrder(client(), id, "Cliente paga na sexta"),
    ).resolves.toEqual({ status: "AWAITING_FINANCE" });
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      method: "POST",
      path: `/api/v1/orders/${encodedId}/forward`,
      auth: "Bearer finance-session",
    });
    expect(JSON.parse(requests[0].body)).toEqual({
      justification: "Cliente paga na sexta",
    });
  });

  it("sends accents, dashes and emoji unchanged", async () => {
    const text = "Cliente paga na sexta – confirmado por telefone 🙂👍";
    const requests = answer("post", "/api/v1/orders/:id/forward", {
      status: "AWAITING_FINANCE",
    });

    await forwardOrder(client(), id, text);

    expect(JSON.parse(requests[0].body)).toEqual({ justification: text });
  });

  it("rejects an answer with another status", async () => {
    answer("post", "/api/v1/orders/:id/forward", { status: "SENT" });

    await expect(
      forwardOrder(client(), id, "texto longo ok"),
    ).rejects.toBeInstanceOf(ApiContractError);
  });

  it("lets an error answer through unchanged", async () => {
    answer(
      "post",
      "/api/v1/orders/:id/forward",
      { type: "https://node-boilerplate.dev/problems/order-not-forwardable" },
      409,
    );

    await expect(
      forwardOrder(client(), id, "texto longo ok"),
    ).rejects.toMatchObject({
      status: 409,
    });
  });
});

describe("finance queue API", () => {
  it("reads the queue in the server order", async () => {
    const second = { ...row, id: "8a1d4b63-3a2f-4e56-9e4c-7b5b0e8b2f21" };
    const requests = answer("get", "/api/v1/finance-queue", {
      orders: [row, second],
    });

    const queue = await getFinanceQueue(client());

    expect(queue.orders.map((order) => order.id)).toEqual([row.id, second.id]);
    expect(requests).toEqual([
      {
        method: "GET",
        path: "/api/v1/finance-queue",
        auth: "Bearer finance-session",
        body: "",
      },
    ]);
  });

  it.each([
    ["a total as a string", { ...row, totalCents: "1" }],
    ["an id that is not a UUID", { ...row, id: "1" }],
    ["a missing seller", { ...row, seller: undefined }],
  ])("rejects a queue with %s", async (_name, bad) => {
    answer("get", "/api/v1/finance-queue", { orders: [bad] });

    await expect(getFinanceQueue(client())).rejects.toBeInstanceOf(
      ApiContractError,
    );
  });

  it("reports a refused role as an API error", async () => {
    answer("get", "/api/v1/finance-queue", { title: "no" }, 403);

    await expect(getFinanceQueue(client())).rejects.toBeInstanceOf(ApiError);
  });
});

describe("approve order API", () => {
  it("sends no body when nobody authorized it", async () => {
    const requests = answer("post", "/api/v1/orders/:id/approve", sent);

    await expect(approveOrder(client(), id)).resolves.toEqual(sent);
    await approveOrder(client(), id, "");

    expect(requests).toHaveLength(2);
    expect(requests[0]).toMatchObject({
      method: "POST",
      path: `/api/v1/orders/${encodedId}/approve`,
      body: "",
    });
    expect(requests[1].body).toBe("");
  });

  it("sends exactly the authorizer when there is one", async () => {
    const requests = answer("post", "/api/v1/orders/:id/approve", sent);

    await approveOrder(client(), id, "Diretoria – Rafael");

    expect(JSON.parse(requests[0].body)).toEqual({
      authorizedBy: "Diretoria – Rafael",
    });
  });

  it.each([
    ["no order number", { status: "SENT", valuesChanged: false }],
    ["another status", { ...sent, status: "APPROVED" }],
    ["no valuesChanged", { status: "SENT", erpOrderNumber: 70003 }],
  ])("rejects a success with %s", async (_name, body) => {
    answer("post", "/api/v1/orders/:id/approve", body);

    await expect(approveOrder(client(), id)).rejects.toBeInstanceOf(
      ApiContractError,
    );
  });

  it("waits up to 90 seconds, as the server can take about 65", async () => {
    const request = vi.fn().mockResolvedValue(sent);

    await approveOrder({ request } as unknown as ApiClient, "abc");

    expect(request).toHaveBeenCalledWith(
      "api/v1/orders/abc/approve",
      expect.objectContaining({ method: "POST", timeoutMs: 90_000 }),
    );
  });
});

describe("reject order API", () => {
  it("posts exactly the reason", async () => {
    const requests = answer("post", "/api/v1/orders/:id/reject", {
      status: "REJECTED",
    });

    await expect(
      rejectOrder(client(), id, "Título vencido há 40 dias"),
    ).resolves.toEqual({ status: "REJECTED" });
    expect(requests[0]).toMatchObject({
      method: "POST",
      path: `/api/v1/orders/${encodedId}/reject`,
    });
    expect(JSON.parse(requests[0].body)).toEqual({
      reason: "Título vencido há 40 dias",
    });
  });

  it("rejects an answer with another status", async () => {
    answer("post", "/api/v1/orders/:id/reject", { status: "APPROVED" });

    await expect(
      rejectOrder(client(), id, "motivo válido"),
    ).rejects.toBeInstanceOf(ApiContractError);
  });
});
