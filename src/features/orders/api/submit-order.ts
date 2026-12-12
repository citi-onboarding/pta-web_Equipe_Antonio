import type { ApiClient } from "@/shared/lib/api/create-client";
import { sendOrder } from "./send-order";

export type SubmitOptions = {
  /** Confirms the changed prices of the conflict that returned this quote. */
  priceQuote?: string;
  /** The seller says the lines marked for review were checked. */
  reviewConfirmed?: boolean;
};

export function submitOrder(
  client: ApiClient,
  id: string,
  { priceQuote, reviewConfirmed }: SubmitOptions = {},
) {
  const quoted = priceQuote !== undefined;
  // The server's body is strict: each field goes only when it says something.
  if (!quoted && !reviewConfirmed) return sendOrder(client, id, "submit");
  return sendOrder(client, id, "submit", {
    headers: quoted ? { "Order-Price-Quote": priceQuote } : undefined,
    body: {
      ...(quoted && { confirmPrices: true }),
      ...(reviewConfirmed && { reviewConfirmed: true }),
    },
  });
}
