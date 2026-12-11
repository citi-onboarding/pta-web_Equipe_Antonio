import type { ApiClient } from "@/shared/lib/api/create-client";
import { sendOrder } from "./send-order";

/** A price quote confirms the changed prices of the conflict that returned it. */
export function submitOrder(
  client: ApiClient,
  id: string,
  priceQuote?: string,
) {
  if (priceQuote === undefined) return sendOrder(client, id, "submit");
  return sendOrder(client, id, "submit", {
    headers: { "Order-Price-Quote": priceQuote },
    body: { confirmPrices: true },
  });
}
