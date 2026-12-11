import { ApiError } from "@/shared/lib/api/errors";
import type { OrderImport } from "@/shared/lib/order-import";

import { problemBase } from "../lib/order-problems";
import type { OrderDetail, OrderStatus } from "../types/order";
import type { OrderSent } from "../types/order-submission";
import { needsReview } from "../lib/order-review";
import { moveOrder } from "./example-history";
import { exampleSeller } from "./example-orders";
import type { SubmitOptions } from "./submit-order";

// Sample answers in the shape of the API contract. These products choose the
// outcome: one changes its price, the other fails the first delivery.
const repricedProduct = "EX-P-002";
const newUnitPriceCents = 1940;
const failingProduct = "EX-P-003";
const priceQuote = "example-quote";

type Write = (order: OrderDetail) => void;

function failure(
  status: number,
  type: string,
  body: Record<string, unknown> = {},
  headers?: HeadersInit,
) {
  return new ApiError("Example order could not be sent.", {
    status,
    url: "api/v1/orders",
    body: { type: `${problemBase}${type}`, ...body },
    headers: new Headers(headers),
  });
}

function moveTo(order: OrderDetail, status: OrderStatus): OrderDetail {
  return moveOrder(order, status, { name: exampleSeller, role: "SELLER" });
}

function reprice(order: OrderDetail): OrderDetail {
  const items = order.items.map((item) =>
    item.productCode === repricedProduct
      ? {
          ...item,
          unitPriceCents: newUnitPriceCents,
          subtotalCents: newUnitPriceCents * item.quantity,
        }
      : item,
  );
  const totalCents = items.reduce((sum, item) => sum + item.subtotalCents, 0);
  const credit = order.credit && {
    ...order.credit,
    exceedsCents: Math.max(0, totalCents - order.credit.availableCents),
  };
  return { ...order, items, totalCents, credit };
}

function deliver(order: OrderDetail, write: Write, number: number): OrderSent {
  write({ ...moveTo(order, "SENT"), erpOrderNumber: number });
  return { status: "SENT", erpOrderNumber: number, valuesChanged: false };
}

export function submitExample(
  order: OrderDetail,
  {
    priceQuote: quote,
    reviewConfirmed,
    imported,
  }: SubmitOptions & { imported?: OrderImport },
  write: Write,
  nextNumber: () => number,
): OrderSent {
  if (order.status !== "DRAFT") throw failure(409, "order-not-draft");
  // A PDF order needs its stored review; a manual one, the confirmation.
  if (imported) {
    if (!imported.review?.current)
      throw failure(409, "import-review-required", {
        reason: imported.review ? "stale" : "missing",
      });
  } else if (!reviewConfirmed && needsReview(order.items, []))
    throw failure(422, "order-review-required");

  let checked = order;
  const repriced = order.items.find(
    (item) =>
      item.productCode === repricedProduct &&
      item.unitPriceCents !== newUnitPriceCents,
  );
  if (repriced) {
    const next = reprice(order);
    if (quote !== priceQuote)
      throw failure(
        409,
        "order-prices-changed",
        {
          items: [
            {
              productCode: repricedProduct,
              oldUnitPriceCents: repriced.unitPriceCents,
              newUnitPriceCents,
            },
          ],
          newTotalCents: next.totalCents,
        },
        { "Order-Price-Quote": priceQuote },
      );
    checked = next;
  }

  const { credit, totalCents } = checked;
  if (credit && totalCents > credit.availableCents) {
    write(moveTo(checked, "CREDIT_BLOCKED"));
    throw failure(409, "order-submit-blocked", {
      reasons: ["CREDIT_LIMIT"],
      credit: {
        availableCents: credit.availableCents,
        totalCents,
        exceedsCents: totalCents - credit.availableCents,
      },
    });
  }

  if (checked.items.some((item) => item.productCode === failingProduct)) {
    write(moveTo(checked, "SEND_ERROR"));
    throw failure(503, "order-send-failed");
  }

  return deliver(checked, write, nextNumber());
}

export function retryExample(
  order: OrderDetail,
  write: Write,
  nextNumber: () => number,
): OrderSent {
  if (order.status !== "SEND_ERROR") throw failure(409, "order-not-retryable");
  return deliver(order, write, nextNumber());
}
