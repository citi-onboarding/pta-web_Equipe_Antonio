import type { ApiClient } from "@/shared/lib/api/create-client";

import { orderRejectedSchema } from "../types/finance";

export function rejectOrder(client: ApiClient, id: string, reason: string) {
  return client.request(`api/v1/orders/${encodeURIComponent(id)}/reject`, {
    method: "POST",
    body: { reason },
    schema: orderRejectedSchema,
  });
}
