import { QueryClient } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { ApiContractError } from "@/shared/lib/api/errors";
import { parseAbsolute } from "@/shared/lib/datetime";
import { server } from "@/shared/testing/msw/server";

import {
  createApiOrderSource,
  createExampleOrderSource,
} from "../api/order-source";
import { orderQueryOptions } from "../queries/order-queries";

describe("order sources", () => {
  it("uses the protected API without falling back to a sample on failure", async () => {
    const requests: string[] = [];
    server.use(
      http.post("http://localhost:3001/api/v1/orders", ({ request }) => {
        requests.push(request.headers.get("Authorization") ?? "");
        return HttpResponse.json({}, { status: 503 });
      }),
    );
    const source = createApiOrderSource(
      createApiClient({
        baseUrl: "http://localhost:3001",
        getAuthHeaders: () => ({ Authorization: "Bearer test-seller" }),
      }),
    );
    await expect(source.createDraft("EX-C-9005")).rejects.toMatchObject({
      status: 503,
    });
    expect(requests).toEqual(["Bearer test-seller"]);
  });

  it("keeps example drafts only in its query cache and sends no HTTP", async () => {
    const requests: string[] = [];
    server.use(
      http.all("http://localhost:3001/*", ({ request }) => {
        requests.push(request.url);
        return HttpResponse.error();
      }),
    );
    const cache = new QueryClient();
    const source = createExampleOrderSource(cache);
    const products = await source.searchProducts("  cabo  ");
    expect(products.products).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ unit: "M", listPriceCents: 1000 }),
      ]),
    );
    const created = await source.createDraft("EX-C-9005");
    expect(created).toMatchObject({
      status: "DRAFT",
      customer: { code: "EX-C-9005" },
      items: [],
      history: [{ fromStatus: null, toStatus: "DRAFT" }],
    });
    const updated = await source.replaceItems(created.id, [
      { productCode: products.products[0].code, quantity: 2 },
    ]);
    expect(updated).toMatchObject({
      items: [{ quantity: 2 }],
      totalCents: products.products[0].listPriceCents * 2,
    });
    const reader = createExampleOrderSource(cache);
    const initialDetail = await reader.getOrder(created.id);
    expect(updated).toMatchObject({
      history: [{ fromStatus: null, toStatus: "DRAFT" }],
    });
    expect(initialDetail).toBe(updated);
    const result = await reader.listOrders({
      customer: "EX-C-9005",
      status: "DRAFT",
      page: 1,
    });
    expect(result.orders).toEqual([
      expect.objectContaining({
        id: created.id,
        status: "DRAFT",
        seller: "Marina Teixeira",
        erpOrderNumber: null,
        createdAt: initialDetail.history[0].changedAt,
      }),
    ]);
    await expect(
      createExampleOrderSource(new QueryClient()).getOrder(created.id),
    ).rejects.toMatchObject({ status: 404 });
    expect(requests).toEqual([]);
  });

  it("keeps a sample draft while the tab cache would otherwise discard it", async () => {
    const cache = new QueryClient({
      defaultOptions: { queries: { gcTime: 0 } },
    });
    const source = createExampleOrderSource(cache);
    const draft = await source.createDraft("EX-C-9001");
    await new Promise((resolve) => setTimeout(resolve, 20));
    await expect(source.getOrder(draft.id)).resolves.toMatchObject({
      id: draft.id,
    });
  });
});

describe("order list sources", () => {
  const endpoint = "http://localhost:3001/api/v1/orders";
  const summary = {
    id: "0f104afd-213b-4d73-a857-d24f8c047f7a",
    status: "SENT",
    customer: { code: "C0007", companyName: "Customer Seven" },
    seller: "Juliana Freitas",
    createdAt: "2026-12-01T14:10:00-03:00",
    totalCents: 75600,
    erpOrderNumber: 70001,
  };
  const second = {
    ...summary,
    id: "0f104afd-213b-4d73-a857-d24f8c047f7b",
    createdAt: "2026-11-30T14:10:00-03:00",
    erpOrderNumber: null,
  };

  function apiSource() {
    return createApiOrderSource(
      createApiClient({
        baseUrl: "http://localhost:3001",
        getAuthHeaders: () => ({ Authorization: "Bearer test-session" }),
      }),
    );
  }

  it("sends exact list filters, omits unset values, and preserves server order", async () => {
    const requests: [string | null, Record<string, string>][] = [];
    const orders = [second, summary];
    server.use(
      http.get(endpoint, ({ request }) => {
        const params = new URL(request.url).searchParams;
        requests.push([
          request.headers.get("Authorization"),
          Object.fromEntries(params),
        ]);
        return HttpResponse.json({
          orders,
          page: Number(params.get("page")),
          totalPages: 3,
        });
      }),
    );
    const source = apiSource();

    await expect(
      source.listOrders({
        customer: "C0007",
        status: "SENT",
        seller: "Juliana Freitas",
        page: 2,
      }),
    ).resolves.toEqual({ orders, page: 2, totalPages: 3 });
    await expect(source.listOrders({ page: 1 })).resolves.toEqual({
      orders,
      page: 1,
      totalPages: 3,
    });
    expect(requests).toEqual([
      [
        "Bearer test-session",
        {
          customer: "C0007",
          status: "SENT",
          seller: "Juliana Freitas",
          page: "2",
        },
      ],
      ["Bearer test-session", { page: "1" }],
    ]);
  });

  it("returns list timestamps compatible with the Recife date helper", async () => {
    server.use(
      http.get(endpoint, () =>
        HttpResponse.json({
          orders: [{ ...summary, createdAt: "2026-12-01T17:10:00.123456Z" }],
          page: 1,
          totalPages: 1,
        }),
      ),
    );
    const result = await apiSource().listOrders({ page: 1 });
    expect(() => parseAbsolute(result.orders[0].createdAt)).not.toThrow();
  });
  it.each([
    [
      "invalid order status",
      { orders: [{ ...summary, status: "UNKNOWN" }], page: 1, totalPages: 1 },
    ],
    [
      "invalid date",
      {
        orders: [{ ...summary, createdAt: "2026-12-01" }],
        page: 1,
        totalPages: 1,
      },
    ],
    [
      "invalid ERP number",
      {
        orders: [{ ...summary, erpOrderNumber: "70001" }],
        page: 1,
        totalPages: 1,
      },
    ],
    ["invalid page", { orders: [summary], page: 0, totalPages: 1 }],
  ])("rejects a successful API response with %s", async (_scenario, body) => {
    server.use(http.get(endpoint, () => HttpResponse.json(body)));

    await expect(apiSource().listOrders({ page: 1 })).rejects.toBeInstanceOf(
      ApiContractError,
    );
  });

  it.each(["MANAGER", "FINANCE"] as const)(
    "filters example orders by customer, status and exact seller for %s",
    async (role) => {
      const source = createExampleOrderSource(new QueryClient(), role);
      await expect(
        source.listOrders({
          customer: "EX-C-9005",
          status: "SENT",
          seller: "Marina Teixeira",
          page: 1,
        }),
      ).resolves.toEqual({
        orders: [expect.objectContaining({ erpOrderNumber: 70001 })],
        page: 1,
        totalPages: 1,
      });
      await expect(
        source.listOrders({ seller: "marina teixeira", page: 1 }),
      ).resolves.toEqual({
        orders: [],
        page: 1,
        totalPages: 0,
      });
    },
  );

  it("keeps cached seeds unchanged and enforces seller visibility after detail reads", async () => {
    const cache = new QueryClient();
    const manager = createExampleOrderSource(cache, "MANAGER");
    const seller = createExampleOrderSource(cache, "SELLER");
    const teamList = await manager.listOrders({ page: 1 });
    const privateSeed = teamList.orders.find(
      (row) => row.customer.code === "EX-C-9999",
    );
    const visibleSeed = teamList.orders.find(
      (row) => row.erpOrderNumber === 70001,
    );
    expect(privateSeed).toBeDefined();
    expect(visibleSeed).toBeDefined();

    await cache.fetchQuery(orderQueryOptions(manager, privateSeed!.id));
    await cache.fetchQuery(orderQueryOptions(manager, visibleSeed!.id));

    await expect(manager.listOrders({ page: 1 })).resolves.toEqual(teamList);
    await expect(seller.listOrders({ page: 1 })).resolves.toEqual({
      ...teamList,
      orders: teamList.orders.filter((row) => row.seller === "Marina Teixeira"),
    });
    await expect(seller.getOrder(privateSeed!.id)).rejects.toMatchObject({
      status: 404,
    });
    await expect(
      seller.listOrders({ seller: "Marina Teixeira", page: 1 }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      seller.replaceItems(visibleSeed!.id, []),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("keeps the example list newest first and paginates at twenty orders", async () => {
    const source = createExampleOrderSource(new QueryClient(), "SELLER");
    for (let index = 0; index < 21; index++) {
      await source.createDraft("EX-C-9001");
    }

    const first = await source.listOrders({ page: 1 });
    const next = await source.listOrders({ page: 2 });
    const rows = [...first.orders, ...next.orders];

    expect(first).toMatchObject({ page: 1, totalPages: 2 });
    expect(next).toMatchObject({ page: 2, totalPages: 2 });
    expect(first.orders).toHaveLength(20);
    expect(next.orders).toHaveLength(3);
    expect(new Set(rows.map((row) => row.id)).size).toBe(rows.length);
    const timestamps = rows.map((row) => row.createdAt);
    expect(timestamps).toEqual([...timestamps].sort().reverse());
  });
});
