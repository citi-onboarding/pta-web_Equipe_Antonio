import type { ApiClient } from "@/shared/lib/api/create-client";

import {
  historyLoadIssuesSchema,
  type HistoryLoadIssueFilters,
} from "../types/history-load";

/** One page of the latest load's corrected, discarded and pending lines. */
export function getHistoryLoadIssues(
  client: ApiClient,
  { file, type, page }: HistoryLoadIssueFilters,
  signal?: AbortSignal,
) {
  return client.request("api/v1/history-load/issues", {
    schema: historyLoadIssuesSchema,
    params: { file, type, page },
    signal,
  });
}
