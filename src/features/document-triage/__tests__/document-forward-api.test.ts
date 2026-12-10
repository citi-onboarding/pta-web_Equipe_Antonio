import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { ApiContractError } from "@/shared/lib/api/errors";
import { parseAbsolute } from "@/shared/lib/datetime";
import { server } from "@/shared/testing/msw/server";

import { createApiDocumentTriageSource } from "../api/document-triage-source";
import { downloadForwardedDocument } from "../api/download-forwarded-document";
import { forwardDocument } from "../api/forward-document";
import { getForwardState } from "../api/get-forward-state";
import { listForwards } from "../api/list-forwards";
import { documentTriageResultSchema } from "../types/document-triage";
import {
  apiOrigin,
  forwardedAnswer,
  forwardedListItem,
  forwardsUrl,
  otherResult,
  orderResult,
} from "./triage-fixtures";

function client() {
  return createApiClient({
    baseUrl: apiOrigin,
    getAuthHeaders: () => ({ Authorization: "Bearer token" }),
  });
}

const id = otherResult.id;

describe("forwarding in the triage result", () => {
  it("accepts the optional forwarding of an other document", () => {
    const parsed = documentTriageResultSchema.parse(otherResult);

    expect(parsed.forwarding).toEqual(otherResult.forwarding);
  });

  it("keeps parsing a result stored before forwarding existed", () => {
    expect(
      documentTriageResultSchema.parse(orderResult).forwarding,
    ).toBeUndefined();
    expect(
      documentTriageResultSchema.parse({ ...otherResult, forwarding: null })
        .forwarding,
    ).toBeNull();
  });

  it("refuses a destination outside Financeiro and Gerente", () => {
    expect(
      documentTriageResultSchema.safeParse({
        ...otherResult,
        forwarding: { summary: "x", suggestedDestination: "ADMIN" },
      }).success,
    ).toBe(false);
  });
});

describe("document forward API calls", () => {
  it("confirms a forward with only the document and the destination", async () => {
    const requests: Request[] = [];
    const bodies: unknown[] = [];
    server.use(
      http.post(forwardsUrl, async ({ request }) => {
        requests.push(request.clone());
        bodies.push(await request.json());
        return HttpResponse.json(forwardedAnswer, { status: 201 });
      }),
    );

    const answer = await forwardDocument(client(), id, "FINANCE");

    expect(bodies).toEqual([{ documentId: id, destination: "FINANCE" }]);
    expect(requests[0].headers.get("Authorization")).toBe("Bearer token");
    expect(answer.destination).toBe("FINANCE");
    expect(answer.forwardedBy.role).toBe("SELLER");
    expect(answer.forwardedAt).toBe(parseAbsolute(forwardedAnswer.forwardedAt));
  });

  it("accepts the same answer repeated with 200", async () => {
    server.use(
      http.post(forwardsUrl, () => HttpResponse.json(forwardedAnswer)),
    );

    await expect(
      forwardDocument(client(), id, "FINANCE"),
    ).resolves.toMatchObject({ destination: "FINANCE" });
  });

  it("refuses an answer with an unknown destination or sender role", async () => {
    server.use(
      http.post(forwardsUrl, () =>
        HttpResponse.json(
          { ...forwardedAnswer, destination: "ADMIN" },
          { status: 201 },
        ),
      ),
    );

    await expect(
      forwardDocument(client(), id, "FINANCE"),
    ).rejects.toBeInstanceOf(ApiContractError);
  });

  it("reads the forward state of the uploader", async () => {
    server.use(
      http.get(`${forwardsUrl}/${id}`, () =>
        HttpResponse.json({
          canForward: false,
          forward: {
            destination: "MANAGER",
            forwardedAt: forwardedAnswer.forwardedAt,
          },
        }),
      ),
    );

    await expect(getForwardState(client(), id)).resolves.toMatchObject({
      canForward: false,
      forward: { destination: "MANAGER" },
    });
  });

  it("lets a 404 of the forward state reach the caller", async () => {
    server.use(
      http.get(`${forwardsUrl}/${id}`, () =>
        HttpResponse.json({ type: "about:blank" }, { status: 404 }),
      ),
    );

    await expect(getForwardState(client(), id)).rejects.toMatchObject({
      status: 404,
    });
  });

  it("asks one page of one box and validates every item", async () => {
    const urls: string[] = [];
    server.use(
      http.get(forwardsUrl, ({ request }) => {
        urls.push(request.url);
        return HttpResponse.json({
          items: [forwardedListItem],
          page: 2,
          totalPages: 3,
        });
      }),
    );

    const list = await listForwards(client(), "received", 2);

    expect(new URL(urls[0]).searchParams.get("box")).toBe("received");
    expect(new URL(urls[0]).searchParams.get("page")).toBe("2");
    expect(list.items[0].fileAvailable).toBe(true);
    expect(list.totalPages).toBe(3);
  });

  it("refuses a list item without fileAvailable", async () => {
    const incomplete: Partial<typeof forwardedListItem> = {
      ...forwardedListItem,
    };
    delete incomplete.fileAvailable;
    server.use(
      http.get(forwardsUrl, () =>
        HttpResponse.json({ items: [incomplete], page: 1, totalPages: 1 }),
      ),
    );

    await expect(listForwards(client(), "sent", 1)).rejects.toBeInstanceOf(
      ApiContractError,
    );
  });

  it("downloads only a PDF and keeps a 410 for the caller", async () => {
    server.use(
      http.get(`${forwardsUrl}/${id}/file`, () =>
        HttpResponse.arrayBuffer(new TextEncoder().encode("%PDF-1.4").buffer, {
          headers: { "Content-Type": "application/pdf" },
        }),
      ),
    );

    const blob = await downloadForwardedDocument(client(), id);
    expect(blob.type).toBe("application/pdf");

    server.use(
      http.get(`${forwardsUrl}/${id}/file`, () =>
        HttpResponse.json({ type: "about:blank" }, { status: 410 }),
      ),
    );
    await expect(downloadForwardedDocument(client(), id)).rejects.toMatchObject(
      {
        status: 410,
      },
    );

    server.use(
      http.get(`${forwardsUrl}/${id}/file`, () =>
        HttpResponse.text("not a pdf", {
          headers: { "Content-Type": "text/html" },
        }),
      ),
    );
    await expect(
      downloadForwardedDocument(client(), id),
    ).rejects.toBeInstanceOf(ApiContractError);
  });

  it("exposes the four calls on the API source", async () => {
    const source = createApiDocumentTriageSource(client());
    server.use(
      http.get(`${forwardsUrl}/${id}`, () =>
        HttpResponse.json({ canForward: true, forward: null }),
      ),
    );

    expect(source).toHaveProperty("forwardDocument");
    expect(source).toHaveProperty("listForwards");
    expect(source).toHaveProperty("downloadForwarded");
    await expect(source.getForwardState(id)).resolves.toEqual({
      canForward: true,
      forward: null,
    });
  });
});
