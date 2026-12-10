import { ApiError } from "@/shared/lib/api/errors";
import { parseAbsolute } from "@/shared/lib/datetime";

import { exampleCeiling } from "../lib/approval-ceiling";
import { problemBase } from "../lib/order-problems";
import {
  financeQueueSchema,
  orderAwaitingFinanceSchema,
  orderRejectedSchema,
  type ApprovalOverCeiling,
} from "../types/finance";
import type { OrderDetail } from "../types/order";
import { orderSentSchema } from "../types/order-submission";
import { moveOrder } from "./example-history";
import {
  exampleCreditLimits,
  exampleDefaultCreditLimitCents,
  exampleOrders,
  exampleSeller,
} from "./example-orders";
import type { createExampleStore } from "./example-store";

type Role = OrderDetail["history"][number]["changedBy"]["role"];
type Store = ReturnType<typeof createExampleStore>;

// Sample answers in the shape of the API contract, with the same errors.
function failure(status: number, type?: string, figures?: ApprovalOverCeiling) {
  return new ApiError("Example finance request was refused.", {
    status,
    url: "api/v1/orders",
    body: type ? { type: `${problemBase}${type}`, ...figures } : undefined,
  });
}

function examplePosition(order: OrderDetail) {
  const creditLimitCents =
    exampleCreditLimits[order.customer.code] ?? exampleDefaultCreditLimitCents;
  const exceedsCents = order.credit?.exceedsCents ?? 0;
  return {
    creditLimitCents,
    exceedsCents,
    ...exampleCeiling(creditLimitCents, exceedsCents),
  };
}

export function createExampleFinance(
  role: Role,
  store: Store,
  read: (id: string) => OrderDetail,
) {
  const decides = role === "FINANCE" || role === "MANAGER";
  const decider = { name: null, role };
  const waiting = (id: string) => {
    const order = read(id);
    if (order.status !== "AWAITING_FINANCE")
      throw failure(409, "order-not-awaiting-finance");
    return order;
  };

  return {
    forward(id: string, justification: string) {
      if (role !== "SELLER") throw failure(403);
      const order = read(id);
      if (order.status !== "CREDIT_BLOCKED")
        throw failure(409, "order-not-forwardable");
      store.write(
        moveOrder(
          order,
          "AWAITING_FINANCE",
          { name: exampleSeller, role: "SELLER" },
          justification.trim(),
        ),
      );
      return orderAwaitingFinanceSchema.parse({ status: "AWAITING_FINANCE" });
    },

    financeQueue() {
      if (!decides) throw failure(403);
      const orders = [
        ...exampleOrders.map((seed) => ({
          seller: seed.summary.seller,
          order: store.readSeed(seed),
        })),
        ...store.draftIds().flatMap((id) => {
          const order = store.readDraft(id);
          return order ? [{ seller: exampleSeller, order }] : [];
        }),
      ].flatMap(({ seller, order }) => {
        const forwarded = order.history.findLast(
          (change) => change.toStatus === "AWAITING_FINANCE",
        );
        if (order.status !== "AWAITING_FINANCE" || !forwarded) return [];
        return [
          {
            id: order.id,
            customer: order.customer,
            seller,
            totalCents: order.totalCents,
            availableCents: order.credit?.availableCents ?? 0,
            ...examplePosition(order),
            justification: forwarded.note ?? "",
            forwardedAt: forwarded.changedAt,
          },
        ];
      });
      orders.sort(
        (left, right) =>
          parseAbsolute(left.forwardedAt) - parseAbsolute(right.forwardedAt) ||
          left.id.localeCompare(right.id),
      );
      return financeQueueSchema.parse({ orders });
    },

    approve(id: string, authorizedBy?: string) {
      if (!decides) throw failure(403);
      const order = waiting(id);
      const { withinApprovalCeiling, ...figures } = examplePosition(order);
      if (!withinApprovalCeiling)
        throw failure(409, "order-over-approval-ceiling", {
          ...figures,
          totalCents: order.totalCents,
        });
      const number = store.nextNumber();
      const start = Date.now();
      const approved = moveOrder(
        order,
        "APPROVED",
        decider,
        authorizedBy?.trim() || null,
        new Date(start),
      );
      const sending = moveOrder(
        approved,
        "SENDING",
        decider,
        null,
        new Date(start),
      );
      store.write({
        ...moveOrder(sending, "SENT", decider, null, new Date(start)),
        erpOrderNumber: number,
      });
      return orderSentSchema.parse({
        status: "SENT",
        erpOrderNumber: number,
        valuesChanged: false,
      });
    },

    reject(id: string, reason: string) {
      if (!decides) throw failure(403);
      store.write(moveOrder(waiting(id), "REJECTED", decider, reason.trim()));
      return orderRejectedSchema.parse({ status: "REJECTED" });
    },
  };
}
