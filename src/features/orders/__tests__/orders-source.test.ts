import { QueryClient } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { ApiContractError, ApiError } from "@/shared/lib/api/errors";
import { parseAbsolute } from "@/shared/lib/datetime";
import { server } from "@/shared/testing/msw/server";

import {
  createApiOrderSource,
  createExampleOrderSource,
} from "../api/order-source";
import {
  importLinesQueryOptions,
  orderQueryKey,
  orderQueryOptions,
} from "../queries/order-queries";

const reviewed = { reviewConfirmed: true };

describe("order sources", () => {
  it("reads a nine-item sample PDF draft and its imported lines without HTTP", async () => {
    const source = createExampleOrderSource(new QueryClient());
    const id = "3b7e1c52-9a04-4d6b-8f21-5c0e7a91d101";
    expect(source).toHaveProperty("getImportLines");
    const draft = await source.getOrder(id);
    const imported = await source.getImportLines(id);

    expect(draft).toMatchObject({
      status: "DRAFT",
      totalCents: expect.any(Number),
    });
    expect(draft.items).toHaveLength(9);
    expect(imported.orderId).toBe(id);
    expect(imported.lines).toHaveLength(10);
    expect(draft.items[0].unitPriceCents).toBe(4490);
    expect(imported.lines[0].printedUnitPriceCents).toBe(4100);
  });

  it.each(["FINANCE", "ADMIN"] as const)(
    "forbids %s from reading sample import lines with 403",
    async (role) => {
      const source = createExampleOrderSource(new QueryClient(), role);
      const id = "3b7e1c52-9a04-4d6b-8f21-5c0e7a91d101";

      await expect(source.getImportLines(id)).rejects.toMatchObject({
        status: 403,
      });
    },
  );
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
      submissionEnabled: true,
    });
    const updated = await source.replaceItems(created.id, [
      { productCode: products.products[0].code, quantity: 2 },
    ]);
    expect(updated).toMatchObject({
      items: [{ quantity: 2 }],
      totalCents: products.products[0].listPriceCents * 2,
      submissionEnabled: true,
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
    // Sample orders always demonstrate sending, since nothing reaches the ERP.
    await expect(seller.getOrder(visibleSeed!.id)).resolves.toMatchObject({
      submissionEnabled: true,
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
    expect(next.orders).toHaveLength(4);
    expect(new Set(rows.map((row) => row.id)).size).toBe(rows.length);
    const timestamps = rows.map((row) => row.createdAt);
    expect(timestamps).toEqual([...timestamps].sort().reverse());
  });
});

describe("the review of the sample PDF order", () => {
  const id = "3b7e1c52-9a04-4d6b-8f21-5c0e7a91d101";
  const base = "https://node-boilerplate.dev/problems/";

  async function sample() {
    const source = createExampleOrderSource(new QueryClient());
    const order = await source.getOrder(id);
    const items = order.items.map(({ productCode, quantity }) => ({
      productCode,
      quantity,
    }));
    const { lines } = await source.getImportLines(id);
    const decisions = lines.map((line) =>
      line.productCode
        ? {
            lineNumber: line.lineNumber,
            decision: "included" as const,
            productCode: line.productCode,
          }
        : { lineNumber: line.lineNumber, decision: "excluded" as const },
    );
    return { source, items, decisions };
  }

  it("starts without a review and refuses to send, confirmed or not", async () => {
    const { source } = await sample();

    await expect(source.getImportLines(id)).resolves.toMatchObject({
      review: null,
      lines: expect.arrayContaining([
        expect.objectContaining({ decision: null, decidedProductCode: null }),
      ]),
    });
    await expect(source.submit(id, reviewed)).rejects.toMatchObject({
      status: 409,
      body: { type: `${base}import-review-required`, reason: "missing" },
    });
  });

  it("stores the decisions and sends the reviewed order", async () => {
    const { source, items, decisions } = await sample();

    expect(source).toHaveProperty("saveImportReview");
    const saved = await source.saveImportReview(id, {
      items,
      lines: decisions,
    });

    expect(saved.review).toMatchObject({ current: true });
    expect(saved.lines[0]).toMatchObject({
      decision: "included",
      decidedProductCode: decisions[0] && "EX-P-011",
    });
    expect(saved.lines.at(-1)).toMatchObject({
      decision: "excluded",
      decidedProductCode: null,
    });
    await expect(source.submit(id)).resolves.toMatchObject({ status: "SENT" });
  });

  it("makes the review stale when the items change", async () => {
    const { source, items, decisions } = await sample();
    expect(source).toHaveProperty("saveImportReview");
    await source.saveImportReview(id, { items, lines: decisions });
    const changed = items.map((item, index) =>
      index === 0 ? { ...item, quantity: item.quantity + 1 } : item,
    );
    await source.replaceItems(id, changed);

    await expect(source.getImportLines(id)).resolves.toMatchObject({
      review: { current: false },
    });
    await expect(source.submit(id)).rejects.toMatchObject({
      status: 409,
      body: { type: `${base}import-review-required`, reason: "stale" },
    });
    await expect(
      source.saveImportReview(id, { items, lines: decisions }),
    ).rejects.toMatchObject({
      status: 409,
      body: { type: `${base}import-review-stale-items` },
    });
  });

  it.each(["missing", "repeated", "outside the order"])(
    "refuses a review with a %s line",
    async (kind) => {
      const { source, items, decisions } = await sample();
      const [first, ...rest] = decisions;
      const lines =
        kind === "missing"
          ? rest
          : kind === "repeated"
            ? [first, first, ...rest.slice(1)]
            : [{ ...first, productCode: "EX-P-001" }, ...rest];

      expect(source).toHaveProperty("saveImportReview");
      await expect(
        source.saveImportReview(id, {
          items,
          lines: lines as typeof decisions,
        }),
      ).rejects.toMatchObject({
        status: 422,
        body: { type: `${base}import-review-invalid` },
      });
      await expect(source.getImportLines(id)).resolves.toMatchObject({
        review: null,
      });
    },
  );

  it("refuses a review of a manual order and of another role", async () => {
    const source = createExampleOrderSource(new QueryClient());
    const { id: manual } = await source.createDraft("EX-C-9005");
    const review = {
      items: [],
      lines: [{ lineNumber: 1, decision: "excluded" as const }],
    };

    expect(source).toHaveProperty("saveImportReview");
    await expect(source.saveImportReview(manual, review)).rejects.toMatchObject(
      { status: 404 },
    );
    await expect(
      createExampleOrderSource(new QueryClient(), "MANAGER").saveImportReview(
        id,
        review,
      ),
    ).rejects.toMatchObject({ status: 403 });
  });
});

describe("sending through the order sources", () => {
  const base = "https://node-boilerplate.dev/problems/";

  function sampleSource() {
    const requests: string[] = [];
    server.use(
      http.all("http://localhost:3001/*", ({ request }) => {
        requests.push(request.url);
        return HttpResponse.error();
      }),
    );
    const source = createExampleOrderSource(new QueryClient());
    return { source, requests };
  }

  async function draftWith(
    source: ReturnType<typeof createExampleOrderSource>,
    items: { productCode: string; quantity: number }[],
  ) {
    const { id } = await source.createDraft("EX-C-9005");
    await source.replaceItems(id, items);
    return id;
  }

  async function row(
    source: ReturnType<typeof createExampleOrderSource>,
    id: string,
  ) {
    const { orders } = await source.listOrders({ page: 1 });
    return orders.find((order) => order.id === id);
  }

  it("submits and retries through the protected API", async () => {
    const paths: string[] = [];
    const sent = {
      status: "SENT",
      erpOrderNumber: 70001,
      valuesChanged: false,
    };
    server.use(
      http.post(
        "http://localhost:3001/api/v1/orders/:id/:action",
        ({ request }) => {
          paths.push(new URL(request.url).pathname);
          return HttpResponse.json(sent);
        },
      ),
    );
    const source = createApiOrderSource(
      createApiClient({ baseUrl: "http://localhost:3001" }),
    );

    await expect(source.submit("one")).resolves.toEqual(sent);
    await expect(source.retry("one")).resolves.toEqual(sent);
    expect(paths).toEqual([
      "/api/v1/orders/one/submit",
      "/api/v1/orders/one/retry",
    ]);
  });

  it("T15 sends sample drafts with numbers from 70002", async () => {
    const { source, requests } = sampleSource();
    const first = await draftWith(source, [
      { productCode: "EX-P-001", quantity: 2 },
    ]);
    const second = await draftWith(source, [
      { productCode: "EX-P-001", quantity: 3 },
    ]);

    await expect(source.submit(first, reviewed)).resolves.toEqual({
      status: "SENT",
      erpOrderNumber: 70002,
      valuesChanged: false,
    });
    await expect(source.submit(second, reviewed)).resolves.toMatchObject({
      erpOrderNumber: 70003,
    });
    const detail = await source.getOrder(first);
    expect(detail).toMatchObject({ status: "SENT", erpOrderNumber: 70002 });
    expect(detail.history.at(-1)).toMatchObject({
      fromStatus: "DRAFT",
      toStatus: "SENT",
    });
    await expect(row(source, first)).resolves.toMatchObject({
      status: "SENT",
      erpOrderNumber: 70002,
    });
    expect(requests).toEqual([]);
  });

  it("T10 refuses a sample metre item until the review is confirmed", async () => {
    const { source, requests } = sampleSource();
    const id = await draftWith(source, [
      { productCode: "EX-P-001", quantity: 2 },
    ]);

    await expect(source.submit(id)).rejects.toMatchObject({
      status: 422,
      body: { type: `${base}order-review-required` },
    });
    await expect(source.getOrder(id)).resolves.toMatchObject({
      status: "DRAFT",
    });
    await expect(source.submit(id, reviewed)).resolves.toMatchObject({
      status: "SENT",
    });
    expect(requests).toEqual([]);
  });

  it("T15 asks to confirm a changed price before sending", async () => {
    const { source, requests } = sampleSource();
    const id = await draftWith(source, [
      { productCode: "EX-P-002", quantity: 10 },
    ]);

    const conflict: unknown = await source
      .submit(id)
      .catch((reason: unknown) => reason);

    expect(conflict).toMatchObject({
      status: 409,
      body: {
        type: `${base}order-prices-changed`,
        items: [
          {
            productCode: "EX-P-002",
            oldUnitPriceCents: 1890,
            newUnitPriceCents: 1940,
          },
        ],
        newTotalCents: 19_400,
      },
    });
    expect((conflict as ApiError).headers.get("Order-Price-Quote")).toBe(
      "example-quote",
    );
    await expect(source.getOrder(id)).resolves.toMatchObject({
      status: "DRAFT",
      totalCents: 18_900,
    });

    await expect(
      source.submit(id, { priceQuote: "example-quote" }),
    ).resolves.toMatchObject({
      status: "SENT",
    });
    await expect(source.getOrder(id)).resolves.toMatchObject({
      status: "SENT",
      totalCents: 19_400,
      items: [{ unitPriceCents: 1940, subtotalCents: 19_400 }],
    });
    expect(requests).toEqual([]);
  });

  it("T15 blocks a sample order above the available credit", async () => {
    const { source, requests } = sampleSource();
    const id = await draftWith(source, [
      { productCode: "EX-P-001", quantity: 4000 },
    ]);

    await expect(source.submit(id, reviewed)).rejects.toMatchObject({
      status: 409,
      body: {
        type: `${base}order-submit-blocked`,
        reasons: ["CREDIT_LIMIT"],
        credit: {
          availableCents: 3_200_000,
          totalCents: 4_000_000,
          exceedsCents: 800_000,
        },
      },
    });
    const detail = await source.getOrder(id);
    expect(detail.status).toBe("CREDIT_BLOCKED");
    expect(detail.history.at(-1)).toMatchObject({
      fromStatus: "DRAFT",
      toStatus: "CREDIT_BLOCKED",
    });
    expect(requests).toEqual([]);
  });

  it("T15 fails a sample delivery once and sends it on retry", async () => {
    const { source, requests } = sampleSource();
    const id = await draftWith(source, [
      { productCode: "EX-P-003", quantity: 1 },
    ]);

    await expect(source.submit(id)).rejects.toMatchObject({
      status: 503,
      body: { type: `${base}order-send-failed` },
    });
    await expect(source.getOrder(id)).resolves.toMatchObject({
      status: "SEND_ERROR",
    });
    await expect(source.retry(id)).resolves.toMatchObject({
      status: "SENT",
      erpOrderNumber: 70002,
    });
    const detail = await source.getOrder(id);
    expect(detail.history.map((change) => change.toStatus)).toEqual([
      "DRAFT",
      "SEND_ERROR",
      "SENT",
    ]);
    expect(requests).toEqual([]);
  });

  it("S3-12 T12 returns a failed sample delivery with the ERP check note", async () => {
    const { source, requests } = sampleSource();
    const id = await draftWith(source, [
      { productCode: "EX-P-003", quantity: 1 },
    ]);
    await expect(source.submit(id)).rejects.toMatchObject({ status: 503 });
    await expect(source.getOrder(id)).resolves.toMatchObject({
      status: "SEND_ERROR",
      canReturnToDraft: true,
    });

    await expect(source.returnToDraft(id)).resolves.toEqual({
      status: "DRAFT",
    });
    const detail = await source.getOrder(id);
    expect(detail).toMatchObject({ status: "DRAFT", canReturnToDraft: false });
    expect(detail.history.at(-1)).toMatchObject({
      fromStatus: "SEND_ERROR",
      toStatus: "DRAFT",
      note: "Conferido no ERP: o pedido não está lá.",
    });
    expect(requests).toEqual([]);
  });

  it("S3-12 T07 refuses a sample return for other roles and statuses", async () => {
    const { source, requests } = sampleSource();
    const sentSeed = "1a3ae241-de8f-4973-8f2d-20e6ecebe001";
    const draft = await draftWith(source, [
      { productCode: "EX-P-001", quantity: 1 },
    ]);

    await expect(source.returnToDraft(sentSeed)).rejects.toMatchObject({
      status: 409,
      body: { type: `${base}order-not-returnable` },
    });
    await expect(source.returnToDraft(draft)).rejects.toMatchObject({
      status: 409,
      body: { type: `${base}order-not-returnable` },
    });
    for (const role of ["MANAGER", "FINANCE"] as const) {
      const other = createExampleOrderSource(new QueryClient(), role);
      await expect(other.returnToDraft(sentSeed)).rejects.toMatchObject({
        status: 403,
      });
      await expect(other.getOrder(sentSeed)).resolves.toMatchObject({
        canReturnToDraft: false,
      });
    }
    expect(requests).toEqual([]);
  });

  it("T15 refuses to send or retry a sample order in the wrong status", async () => {
    const { source, requests } = sampleSource();
    const draft = await draftWith(source, [
      { productCode: "EX-P-001", quantity: 1 },
    ]);
    const sentSeed = "1a3ae241-de8f-4973-8f2d-20e6ecebe001";

    await expect(source.submit(sentSeed)).rejects.toMatchObject({
      status: 409,
      body: { type: `${base}order-not-draft` },
    });
    await expect(source.retry(draft)).rejects.toMatchObject({
      status: 409,
      body: { type: `${base}order-not-retryable` },
    });
    await expect(source.getOrder(sentSeed)).resolves.toMatchObject({
      erpOrderNumber: 70001,
    });
    expect(requests).toEqual([]);
  });

  it("keeps import-lines query key isolated from orderQueryKey invalidation", async () => {
    const id = "0f104afd-213b-4d73-a857-d24f8c047f7a";
    let importReads = 0;
    server.use(
      http.get(`http://localhost:3001/api/v1/orders/${id}/import-lines`, () => {
        importReads += 1;
        return HttpResponse.json({ orderId: id, lines: [], review: null });
      }),
    );
    const cache = new QueryClient();
    const source = createApiOrderSource(
      createApiClient({ baseUrl: "http://localhost:3001" }),
    );
    const options = importLinesQueryOptions(source, id, true);
    await cache.fetchQuery(options);
    expect(importReads).toBe(1);

    await cache.invalidateQueries({
      queryKey: orderQueryKey(source, id),
      refetchType: "all",
    });

    expect(cache.getQueryState(options.queryKey)?.isInvalidated).toBe(false);
    expect(importReads).toBe(1);
  });
});
