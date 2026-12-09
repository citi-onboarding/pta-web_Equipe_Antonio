import type { ApiClient } from "@/shared/lib/api/create-client";
import { orderImportSchema } from "@/shared/lib/order-import";

export function getImportLines(
  client: ApiClient,
  id: string,
  signal?: AbortSignal,
) {
  return client.request(
    `api/v1/orders/${encodeURIComponent(id)}/import-lines`,
    {
      signal,
      schema: orderImportSchema.refine((answer) => answer.orderId === id, {
        message: "Imported lines belong to another order.",
      }),
    },
  );
}
