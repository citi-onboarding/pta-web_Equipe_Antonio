import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { ApiContractError, ApiError } from "@/shared/lib/api/errors";
import { server } from "@/shared/testing/msw/server";

import { createOrderDraft } from "../api/create-order-draft";
import { createApiDocumentTriageSource } from "../api/document-triage-source";
import { downloadDocument } from "../api/download-document";
import { getTriage } from "../api/get-triage";
import { listTriages } from "../api/list-triages";
import {
  documentTriageListSchema,
  documentTriageResultSchema,
} from "../types/document-triage";
import {
  apiOrigin,
  orderResult,
  triageId,
  triageList,
  triageUrl,
} from "./triage-fixtures";

function client() {
  return createApiClient({
    baseUrl: apiOrigin,
    getAuthHeaders: () => ({ Authorization: "Bearer token" }),
  });
}

describe("document triage API calls", () => {
  it("creates a PDF draft with only the document id and validates imported lines", async () => {
    const requests: Request[] = [];
    const importAnswer = {
      orderId: "0f104afd-213b-4d73-a857-d24f8c047f7a",
      review: null,
      lines: [
        {
          lineNumber: 1,
          printedText: "P00011 disjuntor",
          productCode: "P00011",
          quantity: 1,
          unit: "UN",
          erpUnitPriceCents: 4490,
          printedUnitPriceCents: 4100,
          status: "matched",
          decision: null,
          decidedProductCode: null,
        },
      ],
    };
    server.use(
      http.post(`${triageUrl}/${triageId}/order-draft`, ({ request }) => {
        requests.push(request);
        return HttpResponse.json(importAnswer, { status: 201 });
      }),
    );
    const source = createApiDocumentTriageSource(client());

    expect(source).toHaveProperty("createOrderDraft");
    await expect(source.createOrderDraft(triageId)).resolves.toEqual(
      importAnswer,
    );
    expect(requests).toHaveLength(1);
    expect(requests[0].headers.get("Authorization")).toBe("Bearer token");
    expect(await requests[0].text()).toBe("");
  });

  it("rejects a creation answer with a negative printed price", async () => {
    server.use(
      http.post(`${triageUrl}/${triageId}/order-draft`, () =>
        HttpResponse.json(
          {
            orderId: "0f104afd-213b-4d73-a857-d24f8c047f7a",
            review: null,
            lines: [
              {
                lineNumber: 1,
                printedText: "Produto",
                productCode: "P00011",
                quantity: 1,
                unit: "UN",
                erpUnitPriceCents: 4490,
                printedUnitPriceCents: -1,
                status: "matched",
                decision: null,
                decidedProductCode: null,
              },
            ],
          },
          { status: 201 },
        ),
      ),
    );

    await expect(
      createApiDocumentTriageSource(client()).createOrderDraft(triageId),
    ).rejects.toBeInstanceOf(ApiContractError);
  });

  describe("createOrderDraft timeout", () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    const slowAnswer = {
      orderId: "0f104afd-213b-4d73-a857-d24f8c047f7a",
      review: null,
      lines: [
        {
          lineNumber: 1,
          printedText: "P00011 disjuntor",
          productCode: "P00011",
          quantity: 1,
          unit: "UN",
          erpUnitPriceCents: 4490,
          printedUnitPriceCents: 4100,
          status: "matched",
          decision: null,
          decidedProductCode: null,
        },
      ],
    };

    function delayedFetch(ms: number | null) {
      return vi.fn<typeof fetch>().mockImplementation((_input, init) => {
        return new Promise((resolve, reject) => {
          if (ms !== null) {
            setTimeout(
              () => resolve(Response.json(slowAnswer, { status: 201 })),
              ms,
            );
          }
          init?.signal?.addEventListener(
            "abort",
            () => reject(init.signal?.reason),
            { once: true },
          );
        });
      });
    }

    it("resolves a slow multi-turn extraction arriving after 30 seconds", async () => {
      vi.useFakeTimers();
      const slowClient = createApiClient({
        baseUrl: apiOrigin,
        fetch: delayedFetch(30_000),
      });

      const pending = createOrderDraft(slowClient, triageId);
      await vi.advanceTimersByTimeAsync(30_000);

      await expect(pending).resolves.toEqual(slowAnswer);
    });

    it("aborts with TimeoutError after 120 seconds", async () => {
      vi.useFakeTimers();
      const slowClient = createApiClient({
        baseUrl: apiOrigin,
        fetch: delayedFetch(null),
      });

      let settled = false;
      const pending = createOrderDraft(slowClient, triageId).finally(() => {
        settled = true;
      });
      const rejected = expect(pending).rejects.toHaveProperty(
        "name",
        "TimeoutError",
      );

      await vi.advanceTimersByTimeAsync(119_999);
      expect(settled).toBe(false);
      await vi.advanceTimersByTimeAsync(1);

      await rejected;
    });
  });
  it("lists a page of triages with the session token", async () => {
    const received: Request[] = [];
    server.use(
      http.get(triageUrl, ({ request }) => {
        received.push(request);
        return HttpResponse.json({ ...triageList, page: 2, totalPages: 2 });
      }),
    );

    const list = await listTriages(client(), 2);

    expect(new URL(received[0].url).search).toBe("?page=2");
    expect(received[0].headers.get("Authorization")).toBe("Bearer token");
    expect(list).toMatchObject({ page: 2, totalPages: 2 });
    expect(list.items[0].createdAt).toBe(Date.parse(orderResult.createdAt));
  });

  it("reads one triage, encoding the id", async () => {
    const paths: string[] = [];
    server.use(
      http.get(`${triageUrl}/:id`, ({ request }) => {
        paths.push(new URL(request.url).pathname);
        return HttpResponse.json(orderResult);
      }),
    );

    await getTriage(client(), "a/b?c");

    expect(paths).toEqual(["/api/v1/document-triage/a%2Fb%3Fc"]);
  });

  it("downloads the original PDF, asking for a PDF or a problem", async () => {
    const accepts: (string | null)[] = [];
    server.use(
      http.get(`${triageUrl}/${triageId}/file`, ({ request }) => {
        accepts.push(request.headers.get("Accept"));
        return new HttpResponse("%PDF-1.4", {
          headers: { "Content-Type": "application/pdf" },
        });
      }),
    );

    const blob = await downloadDocument(client(), triageId);

    expect(blob.type).toBe("application/pdf");
    expect(accepts).toEqual(["application/pdf, application/problem+json"]);
  });

  it("refuses a successful download that is not a PDF", async () => {
    server.use(
      http.get(`${triageUrl}/${triageId}/file`, () =>
        HttpResponse.html("<p>sign in</p>"),
      ),
    );

    const promise = downloadDocument(client(), triageId);

    await expect(promise).rejects.toBeInstanceOf(ApiContractError);
    await expect(promise).rejects.toMatchObject({
      status: 200,
      url: `api/v1/document-triage/${triageId}/file`,
      issues: [],
    });
  });

  it("serves the same reads through the API source", async () => {
    server.use(
      http.get(triageUrl, () => HttpResponse.json(triageList)),
      http.get(`${triageUrl}/${triageId}`, () =>
        HttpResponse.json({ title: "Not found" }, { status: 404 }),
      ),
    );
    const source = createApiDocumentTriageSource(client());

    expect(source.kind).toBe("api");
    await expect(source.list(1)).resolves.toMatchObject({ totalPages: 1 });
    await expect(source.get(triageId)).rejects.toBeInstanceOf(ApiError);
  });
});

describe("document triage contract", () => {
  it("accepts a result and turns its date into a timestamp", () => {
    expect(documentTriageResultSchema.parse(orderResult)).toEqual({
      ...orderResult,
      createdAt: Date.parse(orderResult.createdAt),
    });
  });

  it("accepts nulls for what the agent could not tell", () => {
    expect(
      documentTriageResultSchema.safeParse({
        ...orderResult,
        status: "unreadable",
        documentType: null,
        reason: null,
        customer: null,
        steps: [],
      }).success,
    ).toBe(true);
  });

  it("accepts a lower-case date with a long fraction", () => {
    const parsed = documentTriageResultSchema.parse({
      ...orderResult,
      createdAt: "2026-12-02t01:30:00.123456z",
    });

    expect(parsed.createdAt).toBe(Date.parse("2026-12-02T01:30:00.123Z"));
  });

  it.each([
    ["an id that is not a UUID", { id: "42" }],
    ["a date without a time zone", { createdAt: "2026-12-02T01:30:00" }],
    ["an impossible date", { createdAt: "2026-02-30T01:30:00Z" }],
    ["an unknown status", { status: "pending" }],
    ["an unknown document type", { documentType: "invoice" }],
    ["a missing field", { observations: undefined }],
  ])("rejects a result with %s", (_label, change) => {
    expect(
      documentTriageResultSchema.safeParse({ ...orderResult, ...change })
        .success,
    ).toBe(false);
  });

  it("accepts an empty list and rejects page zero", () => {
    expect(
      documentTriageListSchema.safeParse({
        items: [],
        page: 1,
        totalPages: 0,
      }).success,
    ).toBe(true);
    expect(
      documentTriageListSchema.safeParse({ ...triageList, page: 0 }).success,
    ).toBe(false);
  });
});
