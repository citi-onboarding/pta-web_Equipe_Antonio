import type { ApiClient } from "@/shared/lib/api/create-client";

import { financeQueueSchema } from "../types/finance";

/** The orders waiting for finance, oldest first. */
export function getFinanceQueue(client: ApiClient, signal?: AbortSignal) {
  return client.request("api/v1/finance-queue", {
    schema: financeQueueSchema,
    signal,
  });
}
