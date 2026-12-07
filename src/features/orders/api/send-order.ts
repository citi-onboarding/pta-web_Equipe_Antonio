import type { ApiClient } from "@/shared/lib/api/create-client";
import { orderSentSchema } from "../types/order-submission";

/** The server can take about 65 seconds to answer a send. */
export const orderSendTimeoutMs = 90_000;

/** The request submit and retry share: both answer with the sent order. */
export function sendOrder(
  client: ApiClient,
  id: string,
  action: "submit" | "retry",
  confirmation: { headers?: HeadersInit; body?: unknown } = {},
) {
  return client.request(`api/v1/orders/${encodeURIComponent(id)}/${action}`, {
    ...confirmation,
    method: "POST",
    timeoutMs: orderSendTimeoutMs,
    schema: orderSentSchema,
  });
}
