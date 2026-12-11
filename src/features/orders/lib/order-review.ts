import type { OrderImport } from "@/shared/lib/order-import";

import type { OrderItem } from "../types/order";

/**
 * The server's rule for a send that needs the seller's confirmation: an item
 * marked for review, or a line of the PDF that did not match.
 */
export function needsReview(
  items: readonly OrderItem[],
  lines: OrderImport["lines"],
): boolean {
  return (
    items.some((item) => item.needsReview) ||
    lines.some((line) => line.status !== "matched")
  );
}
