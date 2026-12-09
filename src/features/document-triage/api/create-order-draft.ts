import type { ApiClient } from "@/shared/lib/api/create-client";
import { orderImportSchema } from "@/shared/lib/order-import";

/** Multi-turn PDF line extraction can take up to two minutes, beyond the default timeout. */
const ORDER_DRAFT_TIMEOUT_MS = 120_000;

export function createOrderDraft(client: ApiClient, id: string) {
  return client.request(
    `api/v1/document-triage/${encodeURIComponent(id)}/order-draft`,
    {
      method: "POST",
      timeoutMs: ORDER_DRAFT_TIMEOUT_MS,
      schema: orderImportSchema,
    },
  );
}
