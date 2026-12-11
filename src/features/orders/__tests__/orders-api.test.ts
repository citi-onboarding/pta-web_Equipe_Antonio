import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { ApiContractError, ApiError } from "@/shared/lib/api/errors";
import { parseAbsolute } from "@/shared/lib/datetime";
import { server } from "@/shared/testing/msw/server";

import { createOrder } from "../api/create-order";
import { createApiOrderSource } from "../api/order-source";
import { getOrder } from "../api/get-order";
import { searchProducts } from "../api/search-products";
import { updateOrderItems } from "../api/update-order-items";

const origin = "http://localhost:3001";
const orderId = "0f104afd-213b-4d73-a857-d24f8c047f7a";
const order = {
  id: orderId,
  status: "DRAFT",
  customer: { code: "C0007", companyName: "Customer Seven" },
  items: [
    {
      productCode: "P00012",
      description: "Conduit",
      unit: "UN",
      quantity: 40,
      unitPriceCents: 1890,
      subtotalCents: 75600,
      needsReview: false,
    },
  ],
  totalCents: 75600,
  credit: { availableCents: 2_000_000, exceedsCents: 0 },
};

const history = [
  {
    fromStatus: null,
    toStatus: "DRAFT",
    changedBy: { name: null, role: "SELLER" },
    changedAt: "2026-12-01T14:10:00-03:00",
    note: null,
  },
  {
    fromStatus: "CREDIT_BLOCKED",
    toStatus: "AWAITING_FINANCE",
    changedBy: { name: "Patrícia", role: "SELLER" },
    changedAt: "2026-12-01T17:20:00.000Z",
    note: "Análise solicitada",
  },
];

function client() {
  return createApiClient({
    baseUrl: origin,
    getAuthHeaders: () => ({ Authorization: "Bearer seller-session" }),
  });
}

describe("orders API", () => {
  it("reads and validates imported PDF lines using the order id", async () => {
    const answer = {
      orderId,
      lines: [
        {
          lineNumber: 1,
          printedText: "<script>alert(1)</script>",
          productCode: null,
          quantity: null,
          unit: null,
          erpUnitPriceCents: null,
          printedUnitPriceCents: 4100,
          status: "not_found",
          decision: null,
          decidedProductCode: null,
        },
      ],
      review: null,
    };
    server.use(
      http.get(`${origin}/api/v1/orders/${orderId}/import-lines`, () =>
        HttpResponse.json(answer),
      ),
    );
    const source = createApiOrderSource(client());

    expect(source).toHaveProperty("getImportLines");
    await expect(source.getImportLines(orderId)).resolves.toEqual(answer);
  });

  it("rejects imported lines for a different order identity", async () => {
    server.use(
      http.get(`${origin}/api/v1/orders/${orderId}/import-lines`, () =>
        HttpResponse.json({
          orderId: "3b7e1c52-9a04-4d6b-8f21-5c0e7a91d101",
          lines: [],
          review: null,
        }),
      ),
    );

    await expect(
      createApiOrderSource(client()).getImportLines(orderId),
    ).rejects.toBeInstanceOf(ApiContractError);
  });
  it("stores the line review of an order and reads the answer", async () => {
    const review = {
      items: [{ productCode: "P00012", quantity: 40 }],
      lines: [
        { lineNumber: 1, decision: "included", productCode: "P00012" },
        { lineNumber: 2, decision: "excluded" },
      ],
    } as const;
    const answer = {
      orderId,
      lines: [],
      review: { reviewedAt: "2026-12-11T09:00:00.000Z", current: true },
    };
    const bodies: unknown[] = [];
    server.use(
      http.put(
        `${origin}/api/v1/orders/${orderId}/import-review`,
        async ({ request }) => {
          bodies.push(await request.json());
          return HttpResponse.json(answer);
        },
      ),
    );
    const source = createApiOrderSource(client());

    expect(source).toHaveProperty("saveImportReview");
    await expect(
      source.saveImportReview(orderId, {
        items: [...review.items],
        lines: [...review.lines],
      }),
    ).resolves.toEqual(answer);
    expect(bodies).toEqual([review]);
  });

  it("refuses imported lines without the review state", async () => {
    server.use(
      http.get(`${origin}/api/v1/orders/${orderId}/import-lines`, () =>
        HttpResponse.json({ orderId, lines: [] }),
      ),
    );

    await expect(
      createApiOrderSource(client()).getImportLines(orderId),
    ).rejects.toBeInstanceOf(ApiContractError);
  });

  it("creates one draft using only the customer code and validates its response", async () => {
    const requests: unknown[] = [];
    server.use(
      http.post(`${origin}/api/v1/orders`, async ({ request }) => {
        expect(request.headers.get("Authorization")).toBe(
          "Bearer seller-session",
        );
        requests.push(await request.json());
        return HttpResponse.json(order, { status: 201 });
      }),
    );

    await expect(createOrder(client(), "C0007")).resolves.toEqual(order);
    expect(requests).toEqual([{ customerCode: "C0007" }]);
  });

  it("reads a draft using an encoded relative path", async () => {
    const detail = {
      ...order,
      history: [history[0]],
      submissionEnabled: false,
    };
    const paths: string[] = [];
    server.use(
      http.get(`${origin}/api/v1/orders/:id`, ({ request }) => {
        paths.push(new URL(request.url).pathname);
        return HttpResponse.json(detail);
      }),
    );
    await expect(getOrder(client(), orderId)).resolves.toEqual({
      ...detail,
      canReturnToDraft: false,
    });
    expect(paths).toEqual([`/api/v1/orders/${orderId}`]);
  });

  it("reads an order with nullable credit and preserves the history in response order", async () => {
    const detail = {
      ...order,
      status: "AWAITING_FINANCE",
      credit: null,
      history,
      submissionEnabled: true,
    };
    server.use(
      http.get(`${origin}/api/v1/orders/:id`, () => HttpResponse.json(detail)),
    );

    await expect(getOrder(client(), orderId)).resolves.toEqual({
      ...detail,
      canReturnToDraft: false,
    });
  });

  it.each([
    ["missing history", order],
    [
      "a history timestamp without an offset",
      {
        ...order,
        history: [{ ...history[0], changedAt: "2026-12-01T14:10:00" }],
      },
    ],
    [
      "an invalid history role",
      {
        ...order,
        history: [{ ...history[0], changedBy: { name: null, role: "OTHER" } }],
      },
    ],
  ])("rejects a detail response with %s", async (_scenario, detail) => {
    server.use(
      http.get(`${origin}/api/v1/orders/:id`, () => HttpResponse.json(detail)),
    );

    await expect(getOrder(client(), orderId)).rejects.toBeInstanceOf(
      ApiContractError,
    );
  });

  it("returns detail timestamps compatible with the Recife date helper", async () => {
    server.use(
      http.get(`${origin}/api/v1/orders/:id`, () =>
        HttpResponse.json({
          ...order,
          history: [
            { ...history[0], changedAt: "2026-12-01T14:10:00.12345-03:00" },
            { ...history[1], changedAt: "2026-12-01T17:10:00.123456Z" },
          ],
        }),
      ),
    );

    const detail = await getOrder(client(), orderId);
    expect(() =>
      detail.history.map((entry) => parseAbsolute(entry.changedAt)),
    ).not.toThrow();
  });

  it("replaces all lines without sending price, subtotal, total or discount", async () => {
    const requests: unknown[] = [];
    server.use(
      http.put(`${origin}/api/v1/orders/:id/items`, async ({ request }) => {
        requests.push(await request.json());
        return HttpResponse.json(order);
      }),
    );

    await expect(
      updateOrderItems(client(), orderId, [
        { productCode: "P00012", quantity: 40 },
      ]),
    ).resolves.toEqual(order);
    expect(requests).toEqual([
      { items: [{ productCode: "P00012", quantity: 40 }] },
    ]);
  });

  it("searches products by trimmed code or description and validates fields", async () => {
    const searches: string[] = [];
    const result = {
      products: [
        {
          code: "P00012",
          description: "Conduit",
          unit: "UN",
          listPriceCents: 1890,
        },
      ],
    };
    server.use(
      http.get(`${origin}/api/v1/products`, ({ request }) => {
        searches.push(new URL(request.url).searchParams.get("search") ?? "");
        return HttpResponse.json(result);
      }),
    );
    await expect(searchProducts(client(), "  conduit  ")).resolves.toEqual(
      result,
    );
    expect(searches).toEqual(["conduit"]);
  });

  it("rejects malformed order and product responses", async () => {
    server.use(
      http.get(`${origin}/api/v1/orders/:id`, () =>
        HttpResponse.json({ ...order, totalCents: "75600" }),
      ),
      http.get(`${origin}/api/v1/products`, () =>
        HttpResponse.json({ products: [{ code: "P00012" }] }),
      ),
    );
    await expect(getOrder(client(), orderId)).rejects.toBeInstanceOf(
      ApiContractError,
    );
    await expect(searchProducts(client(), "co")).rejects.toBeInstanceOf(
      ApiContractError,
    );
  });

  it("preserves 403 and 404 without leaking the response body to the view", async () => {
    server.use(
      http.get(`${origin}/api/v1/orders/:id`, () =>
        HttpResponse.json({ detail: "private-order-secret" }, { status: 403 }),
      ),
    );
    await expect(getOrder(client(), orderId)).rejects.toMatchObject({
      status: 403,
    } satisfies Partial<ApiError>);
  });
});

describe("order detail submission fields", () => {
  const detail = { ...order, history: [history[0]] };

  function answer(body: object) {
    server.use(
      http.get(`${origin}/api/v1/orders/:id`, () => HttpResponse.json(body)),
    );
  }

  it.each([
    ["an ERP number", { erpOrderNumber: 70001 }],
    ["a null ERP number", { erpOrderNumber: null }],
    ["no ERP number", {}],
    ["the owner flag on", { isOwner: true }],
    ["the return flag on", { canReturnToDraft: true }],
    ["live credit provenance", { credit: { ...order.credit, source: "erp" } }],
    ["the owner flag off", { isOwner: false }],
    ["sending on", { submissionEnabled: true }],
    ["sending off", { submissionEnabled: false }],
  ])("keeps an order with %s", async (_name, extra) => {
    answer({ ...detail, ...extra });

    await expect(getOrder(client(), orderId)).resolves.toStrictEqual({
      canReturnToDraft: false,
      submissionEnabled: false,
      ...detail,
      ...extra,
    });
  });

  it("treats an order without the sending flag as sending off", async () => {
    answer(detail);

    await expect(getOrder(client(), orderId)).resolves.toMatchObject({
      submissionEnabled: false,
    });
  });

  it.each([
    ["a zero ERP number", { erpOrderNumber: 0 }],
    ["a text owner flag", { isOwner: "yes" }],
    ["a text sending flag", { submissionEnabled: "on" }],
    ["a null sending flag", { submissionEnabled: null }],
  ])("rejects an order with %s", async (_name, extra) => {
    answer({ ...detail, ...extra });

    await expect(getOrder(client(), orderId)).rejects.toBeInstanceOf(
      ApiContractError,
    );
  });
});
