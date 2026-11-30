import type { ApiClient } from "@/shared/lib/api/create-client";

import { erpSyncStatusSchema } from "../types/erp-sync-status";

export function getErpSyncStatus(client: ApiClient, signal: AbortSignal) {
  return client.request("/api/v1/erp-sync/status", {
    method: "GET",
    schema: erpSyncStatusSchema,
    signal,
  });
}
