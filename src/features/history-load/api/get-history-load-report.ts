import type { ApiClient } from "@/shared/lib/api/create-client";

import { historyLoadReportSchema } from "../types/history-load";

/** The latest completed history load (ADMIN only; the API checks the role). */
export function getHistoryLoadReport(client: ApiClient, signal?: AbortSignal) {
  return client.request("api/v1/history-load/report", {
    schema: historyLoadReportSchema,
    signal,
  });
}
