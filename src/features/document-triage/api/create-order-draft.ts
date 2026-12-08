import type { ApiClient } from "@/shared/lib/api/create-client";

import { orderImportSchema } from "../types/order-import";

export function createOrderDraft(client: ApiClient, id: string) {
  return client.request(
    `api/v1/document-triage/${encodeURIComponent(id)}/order-draft`,
    { method: "POST", schema: orderImportSchema },
  );
}
