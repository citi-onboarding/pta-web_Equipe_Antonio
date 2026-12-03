import { QueryClient } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { server } from "@/shared/testing/msw/server";

import {
  createApiOrderSource,
  createExampleOrderSource,
} from "../api/order-source";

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
    });
    const updated = await source.replaceItems(created.id, [
      { productCode: products.products[0].code, quantity: 2 },
    ]);
    expect(updated).toMatchObject({
      items: [{ quantity: 2 }],
      totalCents: products.products[0].listPriceCents * 2,
    });
    expect(await source.getOrder(created.id)).toEqual(updated);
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
