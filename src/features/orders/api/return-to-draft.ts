import type { ApiClient } from "@/shared/lib/api/create-client";

import { orderReturnedSchema } from "../types/order";

export function returnToDraft(client: ApiClient, id: string) {
  return client.request(
    `api/v1/orders/${encodeURIComponent(id)}/back-to-draft`,
    {
      method: "POST",
      schema: orderReturnedSchema,
    },
  );
}
