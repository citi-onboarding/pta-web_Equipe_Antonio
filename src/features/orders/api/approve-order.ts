import type { ApiClient } from "@/shared/lib/api/create-client";

import { orderSentSchema } from "../types/order-submission";
import { orderSendTimeoutMs } from "./send-order";

/** Approving sends the order to the ERP, so it can take about 65 seconds. */
export function approveOrder(
  client: ApiClient,
  id: string,
  authorizedBy?: string,
) {
  return client.request(`api/v1/orders/${encodeURIComponent(id)}/approve`, {
    method: "POST",
    ...(authorizedBy ? { body: { authorizedBy } } : {}),
    timeoutMs: orderSendTimeoutMs,
    schema: orderSentSchema,
  });
}
