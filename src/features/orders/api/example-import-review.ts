import { ApiError } from "@/shared/lib/api/errors";
import type { OrderImport } from "@/shared/lib/order-import";

import { problemBase } from "../lib/order-problems";
import type { OrderItemInput } from "./update-order-items";
import type { ImportReviewInput } from "./save-import-review";

// The server's review rules, applied to the sample PDF order.

export type StoredReview = ImportReviewInput & { reviewedAt: string };

export function itemsDigest(items: readonly OrderItemInput[]): string {
  return items
    .map((item) => `${item.productCode}:${item.quantity}`)
    .sort()
    .join("\n");
}

function refusal(id: string, status: number, type: string) {
  return new ApiError("The sample review was refused.", {
    status,
    url: `api/v1/orders/${id}/import-review`,
    body: { type: `${problemBase}${type}` },
  });
}

/** The imported lines with what was decided on them. */
export function reviewedImport(
  imported: OrderImport,
  items: readonly OrderItemInput[],
  review: StoredReview | undefined,
): OrderImport {
  if (!review) return imported;
  return {
    orderId: imported.orderId,
    review: {
      reviewedAt: review.reviewedAt,
      current: itemsDigest(review.items) === itemsDigest(items),
    },
    lines: imported.lines.map((line) => {
      const found = review.lines.find(
        (decided) => decided.lineNumber === line.lineNumber,
      );
      return {
        ...line,
        decision: found?.decision ?? null,
        decidedProductCode:
          found?.decision === "included" ? found.productCode : null,
      };
    }),
  };
}

export function checkExampleReview(
  imported: OrderImport,
  items: readonly OrderItemInput[],
  review: ImportReviewInput,
): void {
  const id = imported.orderId;
  if (itemsDigest(review.items) !== itemsDigest(items))
    throw refusal(id, 409, "import-review-stale-items");
  const decided = new Set(review.lines.map((line) => line.lineNumber));
  const codes = new Set(items.map((item) => item.productCode));
  if (
    decided.size !== review.lines.length ||
    decided.size !== imported.lines.length ||
    imported.lines.some((line) => !decided.has(line.lineNumber)) ||
    review.lines.some(
      (line) => line.decision === "included" && !codes.has(line.productCode),
    )
  )
    throw refusal(id, 422, "import-review-invalid");
}
