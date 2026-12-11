import type { ApiClient } from "@/shared/lib/api/create-client";
import { orderImportSchema } from "@/shared/lib/order-import";

import type { OrderItemInput } from "./update-order-items";

export type LineDecisionInput =
  | { lineNumber: number; decision: "included"; productCode: string }
  | { lineNumber: number; decision: "excluded" };

export type ImportReviewInput = {
  /** What the screen showed: the server refuses a review of other items. */
  items: OrderItemInput[];
  lines: LineDecisionInput[];
};

export function saveImportReview(
  client: ApiClient,
  id: string,
  review: ImportReviewInput,
) {
  return client.request(
    `api/v1/orders/${encodeURIComponent(id)}/import-review`,
    {
      method: "PUT",
      body: review,
      schema: orderImportSchema.refine((answer) => answer.orderId === id, {
        message: "Imported lines belong to another order.",
      }),
    },
  );
}
