import { QueryClient } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { server } from "@/shared/testing/msw/server";

import { exampleSeller } from "../api/example-orders";
import {
  createExampleOrderSource,
  type OrderSource,
} from "../api/order-source";
import { createExampleStore } from "../api/example-store";
import { lastRejectionNote } from "../lib/order-rejection";
import { problemBase } from "../lib/order-problems";
import { financeQueueSchema } from "../types/finance";
import { orderSentSchema } from "../types/order-submission";

const seededWaiting = "1a3ae241-de8f-4973-8f2d-20e6ecebe002";

function sources() {
  const cache = new QueryClient();
  return {
    seller: createExampleOrderSource(cache, "SELLER"),
    finance: createExampleOrderSource(cache, "FINANCE"),
    manager: createExampleOrderSource(cache, "MANAGER"),
    admin: createExampleOrderSource(cache, "ADMIN"),
  };
}

// A sample draft the sample limit blocks: R$ 10,00 available, R$ 20,00 ordered.
async function blockedDraft(seller: OrderSource) {
  const draft = await seller.createDraft("EX-C-9005", {
    companyName: "Elétrica Suape",
    availableCents: 1000,
  });
  await seller.replaceItems(draft.id, [
    { productCode: "EX-P-001", quantity: 2 },
  ]);
  await expect(
    seller.submit(draft.id, { reviewConfirmed: true }),
  ).rejects.toMatchObject({ status: 409 });
  return draft.id;
}

async function problem(promise: Promise<unknown>) {
  const error = (await promise.then(
    () => undefined,
    (caught: unknown) => caught,
  )) as { status?: number; body?: { type?: string } } | undefined;
  return { status: error?.status, type: error?.body?.type };
}

describe("example finance source", () => {
  it("makes no HTTP request", async () => {
    const requests: string[] = [];
    server.use(
      http.all("http://localhost:3001/*", ({ request }) => {
        requests.push(request.url);
        return HttpResponse.error();
      }),
    );
    const { seller, finance } = sources();
    const id = await blockedDraft(seller);

    await seller.forward(id, "Cliente paga na sexta");
    await finance.financeQueue();
    await finance.reject(id, "Título vencido há 40 dias");

    expect(requests).toEqual([]);
  });

  describe("forward", () => {
    it("moves a credit-blocked draft to finance with the trimmed justification", async () => {
      const { seller } = sources();
      const id = await blockedDraft(seller);

      await expect(
        seller.forward(id, "  Cliente paga na sexta  "),
      ).resolves.toEqual({ status: "AWAITING_FINANCE" });

      const order = await seller.getOrder(id);
      expect(order.status).toBe("AWAITING_FINANCE");
      expect(order.history.at(-1)).toMatchObject({
        fromStatus: "CREDIT_BLOCKED",
        toStatus: "AWAITING_FINANCE",
        changedBy: { name: exampleSeller, role: "SELLER" },
        note: "Cliente paga na sexta",
      });
    });

    it("refuses an order that is not credit-blocked", async () => {
      const { seller } = sources();
      const draft = await seller.createDraft("EX-C-9005");

      expect(await problem(seller.forward(draft.id, "texto longo ok"))).toEqual(
        {
          status: 409,
          type: `${problemBase}order-not-forwardable`,
        },
      );
    });

    it("answers 403 to a role that is not a seller", async () => {
      const { seller, finance } = sources();
      const id = await blockedDraft(seller);

      expect(
        (await problem(finance.forward(id, "texto longo ok"))).status,
      ).toBe(403);
    });
  });

  describe("finance queue", () => {
    it("lists the waiting orders oldest first, in the contract shape", async () => {
      const { seller, finance, manager } = sources();
      const id = await blockedDraft(seller);
      await seller.forward(id, "Cliente paga na sexta");

      const queue = await finance.financeQueue();

      expect(financeQueueSchema.parse(queue)).toEqual(queue);
      const orders = (queue as { orders: Array<Record<string, unknown>> })
        .orders;
      expect(orders).toHaveLength(3);
      expect(orders[0]).toEqual({
        id: seededWaiting,
        customer: { code: "EX-C-9007", companyName: "Elétrica Zimbro Ltda" },
        seller: exampleSeller,
        totalCents: 3_380_000,
        availableCents: 3_200_000,
        exceedsCents: 180_000,
        creditLimitCents: 6_000_000,
        exceedsBasisPoints: 300,
        withinApprovalCeiling: true,
        justification: "Análise de crédito solicitada.",
        forwardedAt: "2026-12-01T17:10:00.000Z",
      });
      expect(orders.at(-1)).toMatchObject({
        id,
        customer: { code: "EX-C-9005", companyName: "Elétrica Suape" },
        seller: exampleSeller,
        totalCents: 2000,
        availableCents: 1000,
        exceedsCents: 1000,
        justification: "Cliente paga na sexta",
      });
      expect(await manager.financeQueue()).toEqual(queue);
    });

    it("answers 403 to a seller and to an admin", async () => {
      const { seller, admin } = sources();

      expect((await problem(seller.financeQueue())).status).toBe(403);
      expect((await problem(admin.financeQueue())).status).toBe(403);
    });
  });

  describe("approve", () => {
    it("sends the order and records who approved it by role only", async () => {
      const { seller, finance } = sources();

      const result = await finance.approve(seededWaiting, "Diretoria – Rafael");

      expect(orderSentSchema.parse(result)).toEqual({
        status: "SENT",
        erpOrderNumber: 70002,
        valuesChanged: false,
      });
      const order = await seller.getOrder(seededWaiting);
      expect(order.status).toBe("SENT");
      expect(order.erpOrderNumber).toBe(70002);
      expect(order.history.slice(-3)).toMatchObject([
        {
          fromStatus: "AWAITING_FINANCE",
          toStatus: "APPROVED",
          changedBy: { name: null, role: "FINANCE" },
          note: "Diretoria – Rafael",
        },
        { fromStatus: "APPROVED", toStatus: "SENDING" },
        { fromStatus: "SENDING", toStatus: "SENT" },
      ]);
      const queue = (await finance.financeQueue()) as { orders: unknown[] };
      expect(queue.orders).toEqual([
        expect.objectContaining({
          exceedsBasisPoints: 3200,
          withinApprovalCeiling: false,
        }),
      ]);
    });

    it("keeps no note when nobody authorized it", async () => {
      const { seller, manager } = sources();

      await manager.approve(seededWaiting);

      const order = await seller.getOrder(seededWaiting);
      expect(order.history.at(-3)).toMatchObject({
        toStatus: "APPROVED",
        changedBy: { name: null, role: "MANAGER" },
        note: null,
      });
    });

    it("refuses a second approval and a seller", async () => {
      const { seller, finance } = sources();

      expect((await problem(seller.approve(seededWaiting))).status).toBe(403);
      await finance.approve(seededWaiting);
      expect(await problem(finance.approve(seededWaiting))).toEqual({
        status: 409,
        type: `${problemBase}order-not-awaiting-finance`,
      });
    });
  });

  describe("reject", () => {
    it("rejects with the trimmed reason, which the seller can read", async () => {
      const { seller, finance } = sources();
      const id = await blockedDraft(seller);
      await seller.forward(id, "Cliente paga na sexta");

      await expect(
        finance.reject(id, "  Título vencido há 40 dias  "),
      ).resolves.toEqual({ status: "REJECTED" });

      const order = await seller.getOrder(id);
      expect(order.status).toBe("REJECTED");
      expect(order.history.at(-1)).toMatchObject({
        fromStatus: "AWAITING_FINANCE",
        toStatus: "REJECTED",
        changedBy: { name: null, role: "FINANCE" },
      });
      expect(lastRejectionNote(order)).toBe("Título vencido há 40 dias");
    });

    it("refuses an order that is not waiting and a seller", async () => {
      const { seller, finance } = sources();
      const draft = await seller.createDraft("EX-C-9005");

      expect(
        (await problem(seller.reject(seededWaiting, "motivo válido"))).status,
      ).toBe(403);
      expect(await problem(finance.reject(draft.id, "motivo válido"))).toEqual({
        status: 409,
        type: `${problemBase}order-not-awaiting-finance`,
      });
    });
  });
});

describe("S3-12 example approval ceiling", () => {
  it("preserves edits to a rejected sample seed after returning it", async () => {
    const { seller, finance } = sources();
    await finance.reject(seededWaiting, "Rever os itens do pedido");
    expect((await seller.getOrder(seededWaiting)).canReturnToDraft).toBe(true);
    await expect(seller.returnToDraft(seededWaiting)).resolves.toEqual({
      status: "DRAFT",
    });
    await seller.replaceItems(seededWaiting, [
      { productCode: "EX-P-001", quantity: 4 },
    ]);

    const draft = await seller.getOrder(seededWaiting);
    expect(draft).toMatchObject({
      status: "DRAFT",
      totalCents: 4_000,
      canReturnToDraft: false,
    });
    expect(draft.history.at(-1)).toMatchObject({
      fromStatus: "REJECTED",
      toStatus: "DRAFT",
    });
  });

  it.each([
    [0, 0, true],
    [1_200_000, 2000, true],
    [1_200_001, 2001, false],
  ])(
    "reports sample excess of %s as %s basis points",
    async (exceedsCents, basisPoints, withinCeiling) => {
      const cache = new QueryClient();
      const seller = createExampleOrderSource(cache, "SELLER");
      const finance = createExampleOrderSource(cache, "FINANCE");
      const seed = await seller.getOrder(seededWaiting);
      createExampleStore(cache).write({
        ...seed,
        credit: {
          availableCents: seed.totalCents - exceedsCents,
          exceedsCents,
        },
      });

      const queue = financeQueueSchema.parse(await finance.financeQueue());
      expect(queue.orders.find(({ id }) => id === seededWaiting)).toMatchObject(
        {
          creditLimitCents: 6_000_000,
          exceedsBasisPoints: basisPoints,
          withinApprovalCeiling: withinCeiling,
        },
      );
    },
  );

  it("refuses the 32% card and leaves it waiting while an eligible seed can be approved", async () => {
    const { seller, finance } = sources();
    const queue = financeQueueSchema.parse(await finance.financeQueue());
    const over = queue.orders.find(
      (order) =>
        (order as { exceedsBasisPoints?: number }).exceedsBasisPoints === 3200,
    );
    expect(over).toBeDefined();
    await expect(finance.approve(over!.id)).rejects.toMatchObject({
      status: 409,
      body: {
        type: `${problemBase}order-over-approval-ceiling`,
        creditLimitCents: 10_000_000,
        totalCents: 6_000_000,
        exceedsCents: 3_200_000,
        exceedsBasisPoints: 3200,
      },
    });
    expect((await seller.getOrder(over!.id)).status).toBe("AWAITING_FINANCE");
    await expect(finance.approve(seededWaiting)).resolves.toMatchObject({
      status: "SENT",
    });
  });
});
