import type { ApiClient } from "@/shared/lib/api/create-client";

import { orderImportSchema } from "../types/order-import";

export function getImportLines(client: ApiClient, id: string) {
  return client.request(
    `api/v1/orders/${encodeURIComponent(id)}/import-lines`,
    {
      schema: orderImportSchema.refine((answer) => answer.orderId === id, {
        message: "Imported lines belong to another order.",
      }),
    },
  );
}
