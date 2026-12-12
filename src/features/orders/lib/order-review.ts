import type { OrderItem } from "../types/order";

/**
 * The server's rule for a send of a manual order that needs the seller's
 * confirmation. An order read from a PDF needs its stored line review instead.
 */
export function needsReview(items: readonly OrderItem[]): boolean {
  return items.some((item) => item.needsReview);
}

/** Why a PDF order cannot be sent yet. */
export const importReviewReasons = {
  missing: "Revise as linhas do PDF antes de enviar.",
  stale: "Os itens mudaram depois da revisão. Revise de novo.",
} as const;
