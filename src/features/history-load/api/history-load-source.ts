import type { ApiClient } from "@/shared/lib/api/create-client";

import {
  exampleHistoryLoadReport,
  getExampleHistoryLoadIssues,
} from "../lib/example-history-load";
import type {
  HistoryLoadIssueFilters,
  HistoryLoadIssues,
  HistoryLoadReport,
} from "../types/history-load";
import { getHistoryLoadIssues } from "./get-history-load-issues";
import { getHistoryLoadReport } from "./get-history-load-report";

/** Where the report comes from (VITE_HISTORY_LOAD_SOURCE). */
export type HistoryLoadSourceKind = "example" | "api";

export type HistoryLoadSource = {
  kind: HistoryLoadSourceKind;
  getReport(signal?: AbortSignal): Promise<HistoryLoadReport>;
  getIssues(
    filters: HistoryLoadIssueFilters,
    signal?: AbortSignal,
  ): Promise<HistoryLoadIssues>;
};

/** Real figures from the portal API, sent with the client's session token. */
export function createApiHistoryLoadSource(
  client: ApiClient,
): HistoryLoadSource {
  return {
    kind: "api",
    getReport: (signal) => getHistoryLoadReport(client, signal),
    getIssues: (filters, signal) =>
      getHistoryLoadIssues(client, filters, signal),
  };
}

/** Invented figures, shown with the sample-data notice. */
export function createExampleHistoryLoadSource(): HistoryLoadSource {
  return {
    kind: "example",
    async getReport(signal) {
      signal?.throwIfAborted();
      return exampleHistoryLoadReport();
    },
    async getIssues(filters, signal) {
      signal?.throwIfAborted();
      return getExampleHistoryLoadIssues(filters);
    },
  };
}
