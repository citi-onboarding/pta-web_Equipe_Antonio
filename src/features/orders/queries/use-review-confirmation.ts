import { useState } from "react";

import type { OrderImport } from "@/shared/lib/order-import";

import { needsReview } from "../lib/order-review";
import type { OrderItem } from "../types/order";

/**
 * The seller's statement that the lines to review were checked. It holds for
 * the products and quantities on screen: any change to them takes it back, a
 * new price does not.
 */
export function useReviewConfirmation(
  items: readonly OrderItem[],
  lines: OrderImport["lines"],
  /** The server refused a send for lack of this confirmation. */
  refused: boolean,
) {
  const draft = JSON.stringify(
    items.map((item) => [item.productCode, item.quantity]),
  );
  const [confirmedDraft, setConfirmedDraft] = useState<string | null>(null);
  const [refusedDraft, setRefusedDraft] = useState<string | null>(null);
  // A refusal keeps asking after the next answer replaces it.
  if (refused && refusedDraft !== draft) setRefusedDraft(draft);
  if (confirmedDraft !== null && confirmedDraft !== draft)
    setConfirmedDraft(null);

  return {
    needed: needsReview(items, lines) || refusedDraft === draft,
    confirmed: confirmedDraft === draft,
    confirm: (confirmed: boolean) =>
      setConfirmedDraft(confirmed ? draft : null),
  };
}
