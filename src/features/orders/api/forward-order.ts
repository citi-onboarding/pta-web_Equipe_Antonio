import type { ApiClient } from "@/shared/lib/api/create-client";

import { orderAwaitingFinanceSchema } from "../types/finance";

/** The owner seller sends a credit-blocked order to finance. */
export function forwardOrder(
  client: ApiClient,
  id: string,
  justification: string,
) {
  return client.request(`api/v1/orders/${encodeURIComponent(id)}/forward`, {
    method: "POST",
    body: { justification },
    schema: orderAwaitingFinanceSchema,
  });
}
