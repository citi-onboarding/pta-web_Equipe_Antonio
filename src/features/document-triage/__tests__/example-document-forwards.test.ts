import { describe, expect, it } from "vitest";

import { ApiError } from "@/shared/lib/api/errors";

import { createExampleDocumentTriageSource } from "../api/document-triage-source";
import { problemBase } from "./triage-fixtures";

// MSW fails any unhandled request, so these tests also prove nothing is sent.
function source() {
  return createExampleDocumentTriageSource({ delayMs: 0 });
}

async function sample(samples: ReturnType<typeof source>, kind: string) {
  const items = (await samples.list(1)).items;
  const found = items.find((item) => item.documentType === kind);
  if (!found) throw new Error(`No ${kind} sample.`);
  return found;
}

async function rejection(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error("Expected a rejection.");
}

describe("sample document forwards", () => {
  it("gives the other sample a two-line summary and a Financeiro suggestion", async () => {
    const samples = source();
    const other = await sample(samples, "other");

    const result = await samples.get(other.id);

    expect(result.forwarding?.suggestedDestination).toBe("FINANCE");
    expect(result.forwarding?.summary?.split("\n")).toHaveLength(2);
  });

  it("forwards once and repeats the same answer", async () => {
    const samples = source();
    const other = await sample(samples, "other");

    expect(await samples.getForwardState(other.id)).toEqual({
      canForward: true,
      forward: null,
    });
    const first = await samples.forwardDocument(other.id, "FINANCE");
    const again = await samples.forwardDocument(other.id, "FINANCE");

    expect(first.destination).toBe("FINANCE");
    expect(first.forwardedBy.role).toBe("SELLER");
    expect(first.summary).toContain("\n");
    expect(again).toEqual(first);
    const state = await samples.getForwardState(other.id);
    expect(state.canForward).toBe(false);
    expect(state.forward?.destination).toBe("FINANCE");
  });

  it("refuses another destination after the first", async () => {
    const samples = source();
    const other = await sample(samples, "other");
    await samples.forwardDocument(other.id, "FINANCE");

    const error = await rejection(samples.forwardDocument(other.id, "MANAGER"));

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(409);
    expect((error as ApiError).body).toMatchObject({
      type: `${problemBase}document-already-forwarded`,
    });
  });

  it("refuses an order and an unknown document", async () => {
    const samples = source();
    const order = await sample(samples, "order");

    const notForwardable = await rejection(
      samples.forwardDocument(order.id, "FINANCE"),
    );
    const missing = await rejection(
      samples.forwardDocument(
        "00000000-0000-4000-8000-000000000000",
        "FINANCE",
      ),
    );
    const state = await rejection(samples.getForwardState(order.id));

    expect((notForwardable as ApiError).status).toBe(409);
    expect((notForwardable as ApiError).body).toMatchObject({
      type: `${problemBase}document-not-forwardable`,
    });
    expect((missing as ApiError).status).toBe(404);
    expect((state as ApiError).status).toBe(404);
  });

  it("lists what the session forwarded under sent, and nothing in other sessions", async () => {
    const samples = source();
    const other = await sample(samples, "other");
    expect((await samples.listForwards("sent", 1)).items).toEqual([]);

    await samples.forwardDocument(other.id, "FINANCE");

    const sent = await samples.listForwards("sent", 1);
    expect(sent.items.map((item) => item.documentId)).toEqual([other.id]);
    expect(sent.items[0].fileAvailable).toBe(true);
    expect((await source().listForwards("sent", 1)).items).toEqual([]);
  });

  it("seeds a received box with an available and an expired forward", async () => {
    const samples = source();

    const received = await samples.listForwards("received", 1);

    expect(received.totalPages).toBe(1);
    const available = received.items.filter((item) => item.fileAvailable);
    const expired = received.items.filter((item) => !item.fileAvailable);
    expect(available).toHaveLength(1);
    expect(expired).toHaveLength(1);
    expect(expired[0].summary).toBeNull();
    expect((await samples.listForwards("received", 2)).items).toEqual([]);
  });

  it("shows a confirmed finance forward in the finance received box", async () => {
    const samples = source();
    const other = await sample(samples, "other");
    await samples.forwardDocument(other.id, "FINANCE");

    const received = await samples.listForwards(
      "received",
      1,
      undefined,
      "FINANCE",
    );

    expect(received.items.map((item) => item.documentId)).toContain(other.id);
  });

  it("does not show finance samples in the manager received box", async () => {
    const received = await source().listForwards(
      "received",
      1,
      undefined,
      "MANAGER",
    );

    expect(received.items.every((item) => item.destination === "MANAGER")).toBe(
      true,
    );
  });

  it("shows a confirmed manager forward only to managers", async () => {
    const samples = source();
    const other = await sample(samples, "other");
    await samples.forwardDocument(other.id, "MANAGER");

    const manager = await samples.listForwards(
      "received",
      1,
      undefined,
      "MANAGER",
    );
    const finance = await samples.listForwards(
      "received",
      1,
      undefined,
      "FINANCE",
    );

    expect(manager.items.map((item) => item.documentId)).toContain(other.id);
    expect(finance.items.map((item) => item.documentId)).not.toContain(
      other.id,
    );
  });

  it("downloads the available PDF and answers 410 for the expired one", async () => {
    const samples = source();
    const received = await samples.listForwards("received", 1);
    const available = received.items.find((item) => item.fileAvailable)!;
    const expired = received.items.find((item) => !item.fileAvailable)!;

    const blob = await samples.downloadForwarded(available.documentId);
    const gone = await rejection(samples.downloadForwarded(expired.documentId));
    const missing = await rejection(
      samples.downloadForwarded("00000000-0000-4000-8000-000000000000"),
    );

    expect(blob.type).toBe("application/pdf");
    expect((gone as ApiError).status).toBe(410);
    expect((missing as ApiError).status).toBe(404);
  });
});
